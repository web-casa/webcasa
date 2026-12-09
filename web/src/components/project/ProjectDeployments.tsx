// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { PageHeader } from '@/components/layout/PageContainer'
import {
  DeploymentResponse,
  EnvironmentResponse,
  ProjectResponse,
} from '@/api/client'
import {
  cancelDeploymentMutation,
  deployFromImageMutation,
  deployFromStaticMutation,
  getEnvironmentsOptions,
  getProjectDeploymentsOptions,
  getProjectDeploymentsQueryKey,
  pinDeploymentMutation,
  promoteDeploymentMutation,
  rollbackToDeploymentMutation,
  triggerProjectPipelineMutation,
} from '@/api/client/@tanstack/react-query.gen'
import DeploymentCompactRow from '@/components/deployment/DeploymentCompactRow'
import { RedeploymentModal } from '@/components/deployments/RedeploymentModal'
import {
  RollbackConfirmDialog,
  type RollbackTargetSummary,
} from '@/components/deployments/RollbackConfirmDialog'
import { useCurrentUserRole } from '@/hooks/useCurrentUserRole'
import { useI18n } from '@/i18n'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { RefreshButton } from '@/components/ui/refresh-button'
import { Skeleton } from '@/components/ui/skeleton'
import { KeyboardShortcut } from '@/components/ui/keyboard-shortcut'
import { ErrorAlert } from '@/components/utils/ErrorAlert'
import {
  historicalImageRuntime,
  serviceTemplateDeployOverrides,
} from '@/lib/template-runtime-defaults'
import {
  deploymentRedeployPlan,
  resolveDeploymentSourceType,
} from '@/lib/deployment-source-summary'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  getErrorMessage,
  getExpiredTokenMessage,
  isExpiredTokenError,
} from '@/utils/errorHandling'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { announceOperation } from '@/components/operations/operations-tray-store'
import { useState, useCallback, useEffect, useRef } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Loader2,
  PlusIcon,
  Upload,
  UploadCloud,
  Globe,
} from 'lucide-react'
import { EmptyPlaceholder } from '@/components/ui/empty-placeholder'
import { projectDeploymentsRefetchInterval } from '@/lib/recent-deployments'
import { reportSubmitFailure } from '@/lib/unhandled-rejections'
import {
  AUTO_REFRESH_MAX_POLLS,
  defaultDeployEnvironment,
  projectDeploysImage,
  shouldStopAutoRefresh,
} from '@/lib/project-deploy-action'

const ITEMS_PER_PAGE = 10

export function ProjectDeployments({
  project,
  environmentId,
}: {
  project: ProjectResponse
  /** Only list this environment's deployments; all environments if unset. */
  environmentId?: number
}) {
  const queryClient = useQueryClient()
  const { locale, t } = useI18n()
  const currentUserRole = useCurrentUserRole()
  const canWriteDeployments = currentUserRole !== 'reader'
  const [isRedeployModalOpen, setIsRedeployModalOpen] = useState(false)
  const [rollbackTarget, setRollbackTarget] =
    useState<RollbackTargetSummary | null>(null)
  const [pinningDeploymentId, setPinningDeploymentId] = useState<number | null>(
    null
  )
  const [selectedDeployment, setSelectedDeployment] = useState<number | null>(
    null
  )
  const [promoteDeploymentId, setPromoteDeploymentId] = useState<number | null>(
    null
  )
  const [promoteTargetEnv, setPromoteTargetEnv] = useState<string>('')
  // Snapshot of the row the redeploy/promote dialog was opened from. The list
  // live-polls and pages, so the row can drop off the current page while the
  // dialog is open; the dialog must keep using the deployment the user chose.
  const [pinnedDeployment, setPinnedDeployment] =
    useState<DeploymentResponse | null>(null)
  // Static-files deploy: upload a bundle, then deploy it to an environment.
  const [staticDialogOpen, setStaticDialogOpen] = useState(false)
  const [staticEnv, setStaticEnv] = useState<string>('')
  const [staticFile, setStaticFile] = useState<File | null>(null)
  const [staticUploading, setStaticUploading] = useState(false)
  // Docker-image deploy: deploy a specific (possibly new) image ref.
  const [imageDialogOpen, setImageDialogOpen] = useState(false)
  const [imageEnv, setImageEnv] = useState<string>('')
  const [imageRefInput, setImageRefInput] = useState<string>('')
  const [searchParams, setSearchParams] = useSearchParams()
  const refreshIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const initialDeploymentCountRef = useRef<number | null>(null)
  const autoRefreshPollsRef = useRef(0)
  const [currentPage, setCurrentPage] = useState(1)

  // Handle opening new deployment modal
  const handleOpenNewDeployment = useCallback(() => {
    setSelectedDeployment(null)
    setIsRedeployModalOpen(true)
  }, [])
  const anyDialogOpen =
    isRedeployModalOpen ||
    promoteDeploymentId !== null ||
    rollbackTarget !== null ||
    staticDialogOpen ||
    imageDialogOpen
  const {
    data: deploymentsData,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery({
    ...getProjectDeploymentsOptions({
      path: { id: project.id },
      query: {
        page: currentPage,
        per_page: ITEMS_PER_PAGE,
        environment_id: environmentId,
      },
    }),
    retry: false,
    // Same dialog guard as the interval below: a focus refetch while a dialog
    // is open would shift the selected row off the page just the same.
    refetchOnWindowFocus: () => !anyDialogOpen,
    // A deployment started in the background (webhook, CLI, another tab)
    // must show up without a reload, and a running one must progress.
    // Paused while a dialog is open: the dialogs resolve their target row from
    // this page, and a newer deployment would shift it off the page and strip
    // the dialog of its commit and environment.
    refetchInterval: (query) =>
      anyDialogOpen
        ? false
        : projectDeploymentsRefetchInterval(query.state.data?.deployments),
  })

  const totalPages = deploymentsData
    ? Math.ceil(deploymentsData.total / ITEMS_PER_PAGE)
    : 1

  const stopAutoRefresh = useCallback(() => {
    if (refreshIntervalRef.current) {
      clearInterval(refreshIntervalRef.current)
      refreshIntervalRef.current = null
    }
    initialDeploymentCountRef.current = null
    autoRefreshPollsRef.current = 0
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        next.delete('autoRefresh')
        return next
      },
      { replace: true }
    )
  }, [setSearchParams])

  // Auto-refresh after a deployment was started elsewhere (deployment
  // details, the header Deploy button, a new project's first deploy).
  useEffect(() => {
    const autoRefresh = searchParams.get('autoRefresh')

    if (autoRefresh === 'true' && deploymentsData?.deployments.length) {
      // Store initial deployment count
      if (initialDeploymentCountRef.current === null) {
        initialDeploymentCountRef.current = deploymentsData.deployments.length
      }

      if (
        shouldStopAutoRefresh({
          initialCount: initialDeploymentCountRef.current,
          currentCount: deploymentsData.deployments.length,
          polls: autoRefreshPollsRef.current,
        })
      ) {
        stopAutoRefresh()
      } else if (!refreshIntervalRef.current) {
        // The bound is checked here too: an unchanged list keeps the same
        // query data, so this effect would not run again to stop it.
        refreshIntervalRef.current = setInterval(() => {
          autoRefreshPollsRef.current++
          if (autoRefreshPollsRef.current >= AUTO_REFRESH_MAX_POLLS) {
            stopAutoRefresh()
            return
          }
          refetch()
        }, 1000)
      }
    }
  }, [deploymentsData, searchParams, stopAutoRefresh, refetch])

  // Cleanup interval on unmount
  useEffect(() => {
    return () => {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current)
      }
      initialDeploymentCountRef.current = null
    }
  }, [])

  const createDeployment = useMutation({
    ...triggerProjectPipelineMutation(),
    meta: {
      errorTitle: t('projectDetail.triggerDeploymentError'),
    },
    onSuccess: () => {
      announceOperation(queryClient, t('deployments.triggeredOp'))
      setIsRedeployModalOpen(false)

      // Clear any existing interval
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current)
      }

      // Refresh immediately
      refetch()

      // Set up interval to refresh every 1 second for 5 seconds
      let refreshCount = 0
      refreshIntervalRef.current = setInterval(() => {
        refreshCount++
        refetch()

        if (refreshCount >= 5) {
          if (refreshIntervalRef.current) {
            clearInterval(refreshIntervalRef.current)
            refreshIntervalRef.current = null
          }
        }
      }, 1000)
    },
  })

  // Redeploy path for docker_image projects: re-pull the prebuilt image
  // instead of running the git pipeline (which has no commit/repo to build).
  const redeployImage = useMutation({
    ...deployFromImageMutation(),
    meta: {
      errorTitle: t('deployments.redeployImageError'),
    },
    onSuccess: () => {
      announceOperation(queryClient, t('deployments.triggeredOp'))
      setIsRedeployModalOpen(false)
      refetch()
    },
  })

  const redeployStatic = useMutation({
    ...deployFromStaticMutation(),
    meta: {
      errorTitle: t('deployments.redeployStaticError'),
    },
    onSuccess: () => {
      announceOperation(queryClient, t('deployments.triggeredOp'))
      setIsRedeployModalOpen(false)
      refetch()
    },
  })

  const cancelDeployment = useMutation({
    ...cancelDeploymentMutation(),
    meta: {
      errorTitle: t('deployments.cancelError'),
    },
    onSuccess: () => {
      toast.success(t('deployments.cancelSuccess'))
      refetch()
    },
    onError: (error: any) => {
      // Check if it's an expired token error
      if (isExpiredTokenError(error)) {
        const message = getExpiredTokenMessage(error)
        toast.error(message)
      } else {
        const errorMessage = getErrorMessage(
          error,
          t('deployments.cancelError')
        )
        toast.error(errorMessage)
      }
    },
  })

  const rollbackDeployment = useMutation({
    ...rollbackToDeploymentMutation(),
    meta: {
      errorTitle: t('deployments.rollbackError'),
    },
    onSuccess: () => {
      setRollbackTarget(null)
      refetch()
    },
    onError: (error: any) => {
      // Check if it's an expired token error
      if (isExpiredTokenError(error)) {
        const message = getExpiredTokenMessage(error)
        toast.error(message)
      } else if (error.detail) {
        toast.error(error.detail)
      } else {
        const errorMessage = getErrorMessage(
          error,
          t('deployments.rollbackError')
        )
        toast.error(errorMessage)
      }
    },
  })

  const pinDeploymentMut = useMutation({
    ...pinDeploymentMutation(),
    onMutate: (variables) => {
      setPinningDeploymentId(variables.path.deployment_id)
    },
    onSuccess: (data) => {
      toast.success(
        data.pinned
          ? t('deploymentPin.pinnedSuccess', {
              id: data.deployment_id,
              projectCount: data.project_pinned_count,
              projectLimit: data.project_pin_limit,
            })
          : t('deploymentPin.unpinnedSuccess', {
              id: data.deployment_id,
              projectCount: data.project_pinned_count,
              projectLimit: data.project_pin_limit,
            }),
        {
          description: data.pinned
            ? locale === 'en'
              ? data.retention_note
              : t('deploymentPin.retentionNote')
            : undefined,
        }
      )
      void queryClient.invalidateQueries({
        queryKey: getProjectDeploymentsQueryKey({ path: { id: project.id } }),
      })
      void refetch()
    },
    onError: (error: any) => {
      if (isExpiredTokenError(error)) {
        toast.error(getExpiredTokenMessage(error))
      } else if (error?.detail) {
        toast.error(error.detail)
      } else {
        toast.error(getErrorMessage(error, t('deploymentPin.errorFallback')))
      }
    },
    onSettled: () => {
      setPinningDeploymentId(null)
    },
  })

  // A historical redeploy preserves that deployment's image. A new deployment
  // uses the project's saved service-template image before falling back to the
  // latest deployment (for projects created before runtime persistence).
  const findDeployment = useCallback(
    (id: number | null): DeploymentResponse | undefined => {
      if (id == null) return undefined
      if (pinnedDeployment?.id === id) return pinnedDeployment
      return deploymentsData?.deployments.find((d) => d.id === id)
    },
    [deploymentsData?.deployments, pinnedDeployment]
  )

  const resolveImageRef = useCallback((): string | undefined => {
    const deployments = deploymentsData?.deployments ?? []
    if (selectedDeployment != null) {
      const sel = findDeployment(selectedDeployment)
      if (sel?.metadata?.externalImageRef) return sel.metadata.externalImageRef
    }
    const savedImage = serviceTemplateDeployOverrides(project).image_ref
    if (savedImage) return savedImage
    return (
      deployments.find((d) => d.metadata?.externalImageRef)?.metadata
        ?.externalImageRef ?? undefined
    )
  }, [
    deploymentsData?.deployments,
    findDeployment,
    project,
    selectedDeployment,
  ])

  const imageRef = resolveImageRef()

  const selectedDeploymentRecord = findDeployment(selectedDeployment)
  const selectedDeploymentSourceType = selectedDeploymentRecord
    ? resolveDeploymentSourceType(selectedDeploymentRecord, project.source_type)
    : undefined
  const selectedRedeployPlan = selectedDeploymentRecord
    ? deploymentRedeployPlan(selectedDeploymentRecord, project.source_type)
    : undefined

  /* eslint-disable react-hooks/set-state-in-effect -- the query parameter is
     an external navigation intent that must open the matching controlled dialog. */
  useEffect(() => {
    if (searchParams.get('deploy') !== 'true') return

    const requestedImage = searchParams.get('image')?.trim()
    const nextSearchParams = new URLSearchParams(searchParams)
    nextSearchParams.delete('deploy')
    nextSearchParams.delete('image')
    setSearchParams(nextSearchParams, { replace: true })

    if (project.source_type === 'static_files') {
      setStaticDialogOpen(true)
      return
    }
    if (projectDeploysImage(project)) {
      setImageRefInput(requestedImage || imageRef || '')
      setImageDialogOpen(true)
      return
    }

    handleOpenNewDeployment()
  }, [
    handleOpenNewDeployment,
    imageRef,
    project,
    searchParams,
    setSearchParams,
  ])
  /* eslint-enable react-hooks/set-state-in-effect */

  const handleRedeploy = async ({
    branch,
    commit,
    tag,
    environmentId,
    imageRef: editedImageRef,
    staticBundleId,
  }: {
    branch?: string
    commit?: string
    tag?: string
    environmentId: number
    imageRef?: string
    staticBundleId?: number
  }) => {
    // The same modal also creates a brand-new Git deployment. Historical
    // source routing only applies when a deployment row was selected.
    if (!selectedDeploymentRecord) {
      await createDeployment.mutateAsync({
        path: { id: project.id },
        body: {
          branch,
          commit,
          tag,
          environment_id: environmentId,
        },
      })
      return
    }

    // Redeploy the selected deployment according to its historical source,
    // which can differ from the project's current/default source.
    const redeployPlan = selectedRedeployPlan
    if (!redeployPlan) {
      toast.error(t('deployments.selectedUnavailable'))
      return
    }
    switch (redeployPlan.kind) {
      case 'docker_image': {
        const savedRuntime = selectedDeploymentRecord
          ? historicalImageRuntime(selectedDeploymentRecord.metadata)
          : serviceTemplateDeployOverrides(project)
        const ref = editedImageRef?.trim() || resolveImageRef()
        if (!ref) {
          toast.error(t('projectDetail.noImageRefError'))
          return
        }
        await redeployImage.mutateAsync({
          path: { project_id: project.id, environment_id: environmentId },
          body: { ...savedRuntime, image_ref: ref },
        })
        return
      }
      case 'static_files':
        if (!staticBundleId || staticBundleId !== redeployPlan.staticBundleId) {
          toast.error(t('deployments.storedBundleUnavailable'))
          return
        }
        await redeployStatic.mutateAsync({
          path: { project_id: project.id, environment_id: environmentId },
          body: {
            static_bundle_id: staticBundleId,
            health_check_path:
              selectedDeploymentRecord?.metadata?.healthCheckPath,
          },
        })
        return
      case 'unsupported':
        toast.error(
          redeployPlan.sourceType === 'uploaded_source'
            ? t('deployments.uploadArchiveAgainError')
            : t('deployments.manualNoReusableSource')
        )
        return
      case 'git':
        await createDeployment.mutateAsync({
          path: { id: project.id },
          body: {
            branch,
            commit,
            tag,
            environment_id: environmentId,
          },
        })
    }
  }

  const handleCancelDeployment = async (deploymentId: number) => {
    await cancelDeployment.mutateAsync({
      path: {
        project_id: project.id,
        deployment_id: deploymentId,
      },
    })
  }

  const handleRollbackDeployment = async (deploymentId: number) => {
    // One toast for the whole lifecycle: loading, then replaced by the
    // success toast (with the tray action) or dismissed in favour of the
    // mutation's own error toast.
    const toastId = toast.loading(t('deployments.rollingBackToast'))
    rollbackDeployment.mutate(
      {
        path: {
          project_id: project.id,
          deployment_id: deploymentId,
        },
      },
      {
        onSuccess: () =>
          announceOperation(queryClient, t('deployments.rollbackInitiated'), {
            id: toastId,
          }),
        onError: () => toast.dismiss(toastId),
      }
    )
  }

  // --- Promote deployment ---
  const environmentsQuery = useQuery({
    ...getEnvironmentsOptions({
      path: { project_id: project.id },
    }),
  })
  // Until the user picks one, the image dialog targets production so a
  // first deploy is one click.
  const effectiveImageEnv =
    imageEnv ||
    String(
      defaultDeployEnvironment(
        environmentsQuery.data as EnvironmentResponse[] | undefined
      )?.id ?? ''
    )

  const promoteDeploymentMut = useMutation({
    ...promoteDeploymentMutation(),
    meta: {
      errorTitle: t('deployments.promoteError'),
    },
    onSuccess: () => {
      setPromoteDeploymentId(null)
      setPromoteTargetEnv('')
      refetch()
    },
    onError: (error: any) => {
      if (isExpiredTokenError(error)) {
        toast.error(getExpiredTokenMessage(error))
      } else if (error.detail) {
        toast.error(error.detail)
      } else {
        toast.error(getErrorMessage(error, t('deployments.promoteError')))
      }
    },
  })

  const handlePromoteDeployment = async () => {
    if (!promoteDeploymentId || !promoteTargetEnv) return
    const toastId = toast.loading(t('deployments.promotingToast'))
    promoteDeploymentMut.mutate(
      {
        path: {
          project_id: project.id,
          deployment_id: promoteDeploymentId,
        },
        body: {
          target_environment_id: parseInt(promoteTargetEnv),
        },
      },
      {
        onSuccess: () =>
          announceOperation(queryClient, t('deployments.promotionStarted'), {
            id: toastId,
          }),
        onError: () => toast.dismiss(toastId),
      }
    )
  }

  const deployFromStaticMut = useMutation({
    ...deployFromStaticMutation(),
    meta: { errorTitle: t('deployments.deployStaticError') },
  })

  const deployImageMut = useMutation({
    ...deployFromImageMutation(),
    meta: { errorTitle: t('projectDetail.deployImageError') },
  })

  // Deploy a specific image ref (may differ from the last one) to an environment.
  const handleDeployImage = async () => {
    const ref = imageRefInput.trim()
    if (!ref || !effectiveImageEnv) return
    try {
      await deployImageMut.mutateAsync({
        path: {
          project_id: project.id,
          environment_id: parseInt(effectiveImageEnv),
        },
        body: {
          ...serviceTemplateDeployOverrides(project),
          image_ref: ref,
        },
      })
      announceOperation(queryClient, t('deployments.imageDeployStarted'))
      setImageDialogOpen(false)
      setImageEnv('')
      refetch()
    } catch {
      // The app-wide mutation handler already toasts this failure.
    }
  }

  // Upload the chosen bundle (multipart — file bodies don't go cleanly through
  // the generated SDK, so this uses a raw fetch), then deploy it to the selected
  // environment. Both steps require DeploymentsCreate.
  const handleDeployStatic = async () => {
    if (!staticFile || !staticEnv) return
    setStaticUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', staticFile)
      const uploadRes = await fetch(
        `/api/projects/${project.id}/upload/static`,
        { method: 'POST', credentials: 'include', body: fd }
      )
      if (!uploadRes.ok) {
        const d = (await uploadRes.json().catch(() => null)) as {
          detail?: string
        } | null
        // Not a mutation, so the app-wide handler never sees this failure.
        toast.error(t('deployments.uploadStaticError'), {
          description:
            d?.detail ||
            t('deployments.uploadHttpError', { status: uploadRes.status }),
        })
        return
      }
      const bundle = (await uploadRes.json()) as { id: number }
      await deployFromStaticMut.mutateAsync({
        path: { project_id: project.id, environment_id: parseInt(staticEnv) },
        body: { static_bundle_id: bundle.id },
      })
      announceOperation(queryClient, t('deployments.staticDeployStarted'))
      setStaticDialogOpen(false)
      setStaticFile(null)
      setStaticEnv('')
      refetch()
    } catch (error) {
      // A mutation failure is toasted by the app-wide handler; this only adds
      // one for a network failure of the raw upload above.
      reportSubmitFailure(error)
    } finally {
      setStaticUploading(false)
    }
  }

  // Get environments that are different from the deployment's environment
  const getPromoteTargetEnvironments = (deploymentId: number) => {
    const deployment = findDeployment(deploymentId)
    if (!deployment || !environmentsQuery.data) return []
    return (environmentsQuery.data as EnvironmentResponse[]).filter(
      (env) => env.id !== deployment.environment_id
    )
  }

  // Shared image-deploy dialog — lets a docker_image project deploy a specific
  // (possibly new) image ref, instead of only re-pulling the last one.
  const imageDeployDialog = (
    <Dialog
      open={imageDialogOpen}
      onOpenChange={(open) => {
        if (!open && !deployImageMut.isPending) {
          setImageDialogOpen(false)
          setImageEnv('')
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            {t('deployments.deployImageTitle')}
          </DialogTitle>
          <DialogDescription>
            {t('deployments.deployImageDescription')}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="image-ref">{t('deployments.imageRefLabel')}</Label>
            <Input
              id="image-ref"
              placeholder="ghcr.io/org/app:v1.2.3"
              value={imageRefInput}
              disabled={deployImageMut.isPending}
              onChange={(e) => setImageRefInput(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>{t('deployments.environmentLabel')}</Label>
            <Select value={effectiveImageEnv} onValueChange={setImageEnv}>
              <SelectTrigger>
                <SelectValue
                  placeholder={t('deployments.selectEnvironmentPlaceholder')}
                />
              </SelectTrigger>
              <SelectContent>
                {(
                  environmentsQuery.data as EnvironmentResponse[] | undefined
                )?.map((env) => (
                  <SelectItem key={env.id} value={String(env.id)}>
                    {env.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={deployImageMut.isPending}
            onClick={() => {
              setImageDialogOpen(false)
              setImageEnv('')
            }}
          >
            {t('common.cancel')}
          </Button>
          <Button
            onClick={handleDeployImage}
            disabled={
              !imageRefInput.trim() ||
              !effectiveImageEnv ||
              deployImageMut.isPending
            }
          >
            {deployImageMut.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            {deployImageMut.isPending
              ? t('deployments.deploying')
              : t('deployments.deployImageTitle')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )

  // Shared static-deploy dialog — rendered from both the populated list and the
  // empty state (a brand-new static project has no deployments yet).
  const staticDeployDialog = (
    <Dialog
      open={staticDialogOpen}
      onOpenChange={(open) => {
        if (!open && !staticUploading) {
          setStaticDialogOpen(false)
          setStaticFile(null)
          setStaticEnv('')
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            {t('deployments.deployStaticTitle')}
          </DialogTitle>
          <DialogDescription>
            {t('deployments.deployStaticDescription')}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="static-bundle">
              {t('deployments.bundleLabel')}
            </Label>
            <Input
              id="static-bundle"
              type="file"
              accept=".zip,.tar.gz,.tgz"
              disabled={staticUploading}
              onChange={(e) => setStaticFile(e.target.files?.[0] ?? null)}
            />
            {staticFile && (
              <p className="text-xs text-muted-foreground">
                {staticFile.name} ({(staticFile.size / 1024 / 1024).toFixed(1)}{' '}
                MB)
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label>{t('deployments.environmentLabel')}</Label>
            <Select value={staticEnv} onValueChange={setStaticEnv}>
              <SelectTrigger>
                <SelectValue
                  placeholder={t('deployments.selectEnvironmentPlaceholder')}
                />
              </SelectTrigger>
              <SelectContent>
                {(
                  environmentsQuery.data as EnvironmentResponse[] | undefined
                )?.map((env) => (
                  <SelectItem key={env.id} value={String(env.id)}>
                    {env.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={staticUploading}
            onClick={() => {
              setStaticDialogOpen(false)
              setStaticFile(null)
              setStaticEnv('')
            }}
          >
            {t('common.cancel')}
          </Button>
          <Button
            onClick={handleDeployStatic}
            disabled={!staticFile || !staticEnv || staticUploading}
          >
            {staticUploading && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            {staticUploading
              ? t('deployments.deploying')
              : t('deployments.uploadAndDeploy')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )

  if (error) {
    return (
      <ErrorAlert
        title={t('deployments.loadErrorTitle')}
        description={
          error instanceof Error ? error.message : t('env.loadErrorFallback')
        }
        retry={() => refetch()}
      />
    )
  }

  if (isLoading) {
    return (
      <Card>
        <div className="divide-y divide-border">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="p-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-5 w-20" />
                  <Skeleton className="h-5 w-20" />
                </div>
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-4" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-4" />
                  <Skeleton className="h-4 w-32" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    )
  }

  if (!deploymentsData?.deployments.length && project.hosting === 'external') {
    return (
      <EmptyPlaceholder
        className="border-2 border-dashed"
        icon={Globe}
        title={t('deployments.externalTitle')}
        description={t('deployments.externalDescription')}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link to={`/projects/${project.slug}/analytics`}>
                {t('deployments.setupAnalytics')}
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to={`/projects/${project.slug}/settings/delivery`}>
                {t('deployments.letHostIt')}
              </Link>
            </Button>
          </div>
        }
      />
    )
  }

  if (!deploymentsData?.deployments.length) {
    return (
      <>
        <EmptyPlaceholder
          className="border-2 border-dashed"
          icon={PlusIcon}
          title={
            environmentId === undefined
              ? t('deployments.emptyAllTitle')
              : t('deployments.emptyEnvTitle')
          }
          description={
            environmentId === undefined
              ? t('deployments.emptyAllDescription')
              : t('deployments.emptyEnvDescription')
          }
          action={
            project.source_type === 'static_files' ? (
              <Button onClick={() => setStaticDialogOpen(true)}>
                <Upload className="h-4 w-4 mr-2" />
                {t('deployments.deployStaticTitle')}
              </Button>
            ) : project.source_type === 'uploaded_source' ? (
              <Button asChild>
                <Link to={`/projects/${project.slug}/drop`}>
                  <UploadCloud className="h-4 w-4 mr-2" />
                  {t('deployments.uploadNewSource')}
                </Link>
              </Button>
            ) : projectDeploysImage(project) ? (
              <Button
                onClick={() => {
                  setImageRefInput(imageRef ?? '')
                  setImageDialogOpen(true)
                }}
              >
                <PlusIcon className="h-4 w-4 mr-2" />
                {t('deployments.newDeployment')}
              </Button>
            ) : (
              <Button onClick={handleOpenNewDeployment}>
                <PlusIcon className="h-4 w-4 mr-2" />
                {t('deployments.newDeployment')}
                <KeyboardShortcut
                  shortcut="N"
                  onTrigger={handleOpenNewDeployment}
                />
              </Button>
            )
          }
        />
        {staticDeployDialog}
        {imageDeployDialog}
        <RedeploymentModal
          project={project}
          isOpen={isRedeployModalOpen}
          onClose={() => {
            setIsRedeployModalOpen(false)
            setSelectedDeployment(null)
          }}
          onConfirm={handleRedeploy}
          mode={selectedDeployment ? 'redeploy' : 'new'}
          defaultBranch={
            findDeployment(selectedDeployment)?.branch ?? project.main_branch
          }
          defaultCommit={findDeployment(selectedDeployment)?.commit_hash ?? ''}
          defaultTag={findDeployment(selectedDeployment)?.tag ?? ''}
          defaultType={(() => {
            const deployment = findDeployment(selectedDeployment)
            if (!deployment) return 'branch' // Default to branch for new deployments
            if (deployment?.tag) return 'tag'
            if (deployment?.branch) return 'branch'
            return 'commit'
          })()}
          defaultEnvironment={
            findDeployment(selectedDeployment)?.environment_id ?? undefined
          }
          isLoading={
            createDeployment.isPending ||
            redeployImage.isPending ||
            redeployStatic.isPending
          }
          deploymentSourceType={selectedDeploymentSourceType}
          imageRef={imageRef}
          staticBundleId={
            selectedRedeployPlan?.kind === 'static_files'
              ? selectedRedeployPlan.staticBundleId
              : undefined
          }
        />
      </>
    )
  }

  return (
    <>
      <PageHeader
        className="mb-6"
        title={t('deployments.title')}
        description={t('deployments.description')}
        actions={
          <RefreshButton
            queryKeys={[
              getProjectDeploymentsQueryKey({ path: { id: project.id } }),
            ]}
          />
        }
      />

      <ul aria-label={t('deployments.listAria')} className="space-y-3">
        {deploymentsData.deployments.map((deployment) => (
          <li
            key={deployment.id}
            className="overflow-hidden rounded-lg border bg-card"
          >
            <Link
              to={`/projects/${project.slug}/deployments/${deployment.id}`}
              className="block transition-colors hover:bg-muted/50"
            >
              <DeploymentCompactRow
                deployment={deployment}
                projectSourceType={project.source_type}
                onRedeploy={() => {
                  setPinnedDeployment(deployment)
                  setSelectedDeployment(deployment.id)
                  setIsRedeployModalOpen(true)
                }}
                onCancel={() => handleCancelDeployment(deployment.id)}
                onRollback={() =>
                  setRollbackTarget({
                    id: deployment.id,
                    environmentName: deployment.environment?.name,
                    pinned: deployment.pinned,
                  })
                }
                canWriteDeployments={canWriteDeployments}
                pinPending={
                  pinDeploymentMut.isPending &&
                  pinningDeploymentId === deployment.id
                }
                onTogglePin={() =>
                  pinDeploymentMut.mutate({
                    path: {
                      project_id: project.id,
                      deployment_id: deployment.id,
                    },
                    body: { pinned: !deployment.pinned },
                  })
                }
                onPromote={() => {
                  setPinnedDeployment(deployment)
                  setPromoteDeploymentId(deployment.id)
                  setPromoteTargetEnv('')
                }}
              />
            </Link>
          </li>
        ))}
      </ul>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-muted-foreground">
            <span className="hidden sm:inline">
              {t('deployments.showingRange', {
                start: (currentPage - 1) * ITEMS_PER_PAGE + 1,
                end: Math.min(
                  currentPage * ITEMS_PER_PAGE,
                  deploymentsData.total
                ),
                total: deploymentsData.total,
              })}
            </span>
            <span className="sm:hidden">
              {currentPage} / {totalPages}
            </span>
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              aria-label={t('deployments.previous')}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1 || isFetching}
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="max-sm:sr-only ml-1">
                {t('deployments.previous')}
              </span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              aria-label={t('deployments.next')}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages || isFetching}
            >
              <span className="max-sm:sr-only mr-1">
                {t('deployments.next')}
              </span>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <RedeploymentModal
        project={project}
        isOpen={isRedeployModalOpen}
        onClose={() => {
          setIsRedeployModalOpen(false)
          setSelectedDeployment(null)
        }}
        onConfirm={handleRedeploy}
        mode={selectedDeployment ? 'redeploy' : 'new'}
        defaultBranch={
          findDeployment(selectedDeployment)?.branch ?? project.main_branch
        }
        defaultCommit={findDeployment(selectedDeployment)?.commit_hash ?? ''}
        defaultTag={findDeployment(selectedDeployment)?.tag ?? ''}
        defaultType={(() => {
          const deployment = findDeployment(selectedDeployment)
          if (!deployment) return 'branch' // Default to branch for new deployments
          if (deployment?.tag) return 'tag'
          if (deployment?.branch) return 'branch'
          return 'commit'
        })()}
        defaultEnvironment={
          findDeployment(selectedDeployment)?.environment_id ?? undefined
        }
        isLoading={
          createDeployment.isPending ||
          redeployImage.isPending ||
          redeployStatic.isPending
        }
        deploymentSourceType={selectedDeploymentSourceType}
        imageRef={imageRef}
        staticBundleId={
          selectedRedeployPlan?.kind === 'static_files'
            ? selectedRedeployPlan.staticBundleId
            : undefined
        }
      />

      {/* Promote deployment dialog */}
      <Dialog
        open={promoteDeploymentId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPromoteDeploymentId(null)
            setPromoteTargetEnv('')
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArrowUpRight className="h-5 w-5" />
              {t('deployments.promoteTitle')}
            </DialogTitle>
            <DialogDescription>
              {t('deployments.promoteDescription')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>{t('deployments.targetEnvironmentLabel')}</Label>
              <Select
                value={promoteTargetEnv}
                onValueChange={setPromoteTargetEnv}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={t('deployments.selectEnvironmentPlaceholder')}
                  />
                </SelectTrigger>
                <SelectContent>
                  {promoteDeploymentId &&
                    getPromoteTargetEnvironments(promoteDeploymentId).map(
                      (env) => (
                        <SelectItem key={env.id} value={String(env.id)}>
                          {env.name}
                          {env.protected && t('deployments.protectedSuffix')}
                        </SelectItem>
                      )
                    )}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setPromoteDeploymentId(null)
                setPromoteTargetEnv('')
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button
              onClick={handlePromoteDeployment}
              disabled={!promoteTargetEnv || promoteDeploymentMut.isPending}
            >
              {promoteDeploymentMut.isPending
                ? t('deployments.promoting')
                : t('deployments.promoteButton')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RollbackConfirmDialog
        open={rollbackTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRollbackTarget(null)
        }}
        projectId={project.id}
        deployment={rollbackTarget}
        isRollingBack={rollbackDeployment.isPending}
        onConfirm={(deploymentId) => handleRollbackDeployment(deploymentId)}
      />

      {/* Manual deploy dialogs */}
      {staticDeployDialog}
      {imageDeployDialog}
    </>
  )
}

// Create similar components for other sections:
// - ProjectAnalytics
// - ProjectObservability
// - ProjectStorage
// - ProjectDomains
// - ProjectRuntime
// - ProjectSpeed
