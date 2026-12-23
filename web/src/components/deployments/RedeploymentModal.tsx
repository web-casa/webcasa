// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  checkCommitExistsOptions,
  getDeploymentOptions,
  getEnvironmentsOptions,
  getProjectBySlugOptions,
  getRepositoryByNameOptions,
  getTagsByRepositoryIdOptions,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  CommitInfo,
  EnvironmentResponse,
  ProjectResponse,
  SourceType,
} from '@/api/client/types.gen'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { hashKey, useQuery } from '@tanstack/react-query'
import { useMemo, useState, useEffect } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { branchCommitSha } from '@/lib/project-header-actions'
import {
  defaultDeployEnvironment,
  initialDeployBranch,
  projectDeploysImage,
} from '@/lib/project-deploy-action'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollRegion } from '@/components/ui/scroll-region'
import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  GitCommitHorizontal,
  Loader2,
  RefreshCw,
  Tag,
  Tag as TagIcon,
} from 'lucide-react'
import { BranchSelector, type ResolvedBranch } from './BranchSelector'
import { useBranchVerification } from '@/hooks/useBranchVerification'
import { useDebounce } from '@/hooks/useDebounce'
import { parsePublicRepositoryUrl } from '@/lib/public-repository'
import { gitProviderSetupPath, problemDetail } from '@/lib/api-problem'
import {
  isValidCommitSha,
  redeployGitReference,
} from '@/lib/redeploy-reference'
import { useI18n } from '@/i18n'

function formatCommitDate(date: string) {
  const parsedDate = new Date(date)
  if (Number.isNaN(parsedDate.getTime())) return date

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsedDate)
}

function CommitDetailsCard({
  commit,
  label,
  reference,
  referenceType = 'tag',
}: {
  commit: CommitInfo
  label: string
  reference?: string
  referenceType?: 'branch' | 'tag'
}) {
  const { t } = useI18n()
  return (
    <div className="overflow-hidden rounded-md border bg-muted/20">
      <div className="flex items-center justify-between gap-3 border-b bg-muted/40 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2 text-sm font-medium">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          {label}
        </div>
        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          {reference && (
            <span className="flex min-w-0 items-center gap-1 font-medium text-foreground">
              {referenceType === 'branch' ? (
                <GitBranch className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <TagIcon className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="max-w-40 truncate" title={reference}>
                {reference}
              </span>
            </span>
          )}
          <span className="flex shrink-0 items-center gap-1 font-mono">
            <GitCommitHorizontal className="h-3.5 w-3.5" />
            {commit.sha.slice(0, 12)}
          </span>
        </div>
      </div>
      <div className="space-y-2.5 px-3 py-3">
        <ScrollRegion
          className="max-h-24"
          regionLabel={t('redeploy.commitScrollAria')}
        >
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {commit.message}
          </p>
        </ScrollRegion>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{commit.author}</span>
          <span aria-hidden="true">·</span>
          <span>{formatCommitDate(commit.date)}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{commit.author_email}</span>
        </div>
      </div>
    </div>
  )
}

interface RedeploymentModalProps {
  project: ProjectResponse
  isOpen: boolean
  onClose: () => void
  onConfirm: (reference: {
    branch?: string
    commit?: string
    tag?: string
    environmentId: number
    imageRef?: string
    staticBundleId?: number
  }) => Promise<void>
  defaultBranch?: string
  defaultType?: 'branch' | 'commit' | 'tag'
  defaultEnvironment?: number
  defaultCommit?: string
  defaultTag?: string
  isLoading?: boolean
  mode?: 'new' | 'redeploy' // 'new' = full form, 'redeploy' = simple confirmation
  /**
   * Actual source of the deployment being redeployed. A project's configured
   * source can differ from an individual deployment's source.
   */
  deploymentSourceType?: SourceType
  /**
   * Prebuilt image reference for image deployments. The modal shows an
   * image-deploy view (image + environment, no branch/commit/tag) and the
   * parent re-pulls this image instead of invoking the Git pipeline.
   */
  imageRef?: string | null
  /**
   * Start a new image deploy on the image the chosen environment runs now,
   * rather than `imageRef`, which is only the fallback for one running nothing.
   */
  imageFromEnvironment?: boolean
  /** Stored bundle used to replay a static-files deployment. */
  staticBundleId?: number | null
}

export function RedeploymentModal({
  project,
  isOpen,
  onClose,
  onConfirm,
  defaultBranch,
  defaultEnvironment,
  defaultCommit,
  defaultTag,
  defaultType,
  isLoading,
  mode = 'new',
  deploymentSourceType,
  imageRef,
  imageFromEnvironment = false,
  staticBundleId,
}: RedeploymentModalProps) {
  const { t } = useI18n()
  // A historical deployment can use a different source than the project's
  // current default. Redeploy the selected workload according to its source.
  const sourceType =
    mode === 'redeploy'
      ? (deploymentSourceType ?? project.source_type)
      : project.source_type
  // A new deployment of a Flexible project with no repository pulls an image:
  // the git pipeline would have nothing to build.
  const isImageDeploy =
    mode === 'redeploy'
      ? sourceType === 'docker_image'
      : projectDeploysImage(project)
  const isStaticRedeploy = mode === 'redeploy' && sourceType === 'static_files'
  const isUnsupportedRedeploy =
    mode === 'redeploy' &&
    (sourceType === 'uploaded_source' || sourceType === 'manual')
  // Fetch project details to get repo info and main branch
  const projectQuery = useQuery({
    ...getProjectBySlugOptions({
      path: { slug: project?.slug },
    }),
    enabled: !!project?.slug && isOpen,
  })

  const environmentsQuery = useQuery({
    ...getEnvironmentsOptions({
      path: { project_id: project.id },
    }),
    enabled: !!project.id && isOpen,
  })

  // Compute initial environment value from query data or defaults using useMemo
  const initialEnvironment = useMemo(() => {
    if (defaultEnvironment) return defaultEnvironment
    return defaultDeployEnvironment(environmentsQuery.data)?.id ?? null
  }, [defaultEnvironment, environmentsQuery.data])

  // The branch the dialog starts on follows the environment it starts on,
  // as it does when the user picks an environment, so the first thing it
  // offers is what that environment deploys.
  const initialBranch = useMemo(
    () =>
      initialDeployBranch(
        isImageDeploy
          ? undefined
          : environmentsQuery.data?.find(
              (environment) => environment.id === initialEnvironment
            ),
        defaultBranch,
        projectQuery.data?.main_branch
      ),
    [
      defaultBranch,
      environmentsQuery.data,
      initialEnvironment,
      isImageDeploy,
      projectQuery.data?.main_branch,
    ]
  )

  // State variables that use the computed initial values
  const [selectedBranch, setSelectedBranch] = useState('')
  const [selectedEnvironment, setSelectedEnvironment] = useState<number | null>(
    null
  )
  const [selectedCommit, setSelectedCommit] = useState(defaultCommit || '')
  const [selectedTag, setSelectedTag] = useState(defaultTag || '')
  const [deploymentType, setDeploymentType] = useState<
    'branch' | 'commit' | 'tag'
  >(defaultType || 'branch')
  const [availableBranches, setAvailableBranches] = useState<string[]>([])
  const [availableBranchDetails, setAvailableBranchDetails] = useState<
    ResolvedBranch[]
  >([])
  // Whether the provider's safety cap cut the branch listing short. A capped
  // listing holds a prefix of the repository's branches, so a name it lacks
  // may still exist and must never be reported as missing on its strength.
  const [branchListTruncated, setBranchListTruncated] = useState(false)
  // Once the server has confirmed an environment's branch is gone, the field
  // becomes free text and stays free text while the user types a replacement.
  // Re-verifying each edit passes through "checking", and swapping the input
  // back to the combobox then would pull focus away after one character.
  const [manualBranchEntry, setManualBranchEntry] = useState(false)
  const [commitToCheck, setCommitToCheck] = useState('')
  const [tagToCheck, setTagToCheck] = useState('')
  // What the user typed over the default image for docker_image projects (e.g.
  // a new tag), instead of always re-pulling the same one. Null until they do.
  const [editedImageRef, setEditedImageRef] = useState<string | null>(null)
  const [submissionError, setSubmissionError] = useState<{
    message: string
    setupPath?: string
  } | null>(null)

  const closeDialog = () => {
    setSubmissionError(null)
    onClose()
  }

  const submit = async (
    reference: Parameters<RedeploymentModalProps['onConfirm']>[0]
  ) => {
    setSubmissionError(null)
    try {
      await onConfirm(reference)
    } catch (error) {
      setSubmissionError({
        message: problemDetail(error, t('redeploy.startErrorFallback')),
        setupPath: gitProviderSetupPath(error),
      })
    }
  }

  // Derive effective values (either user-selected or initial/default)
  const effectiveBranch = selectedBranch !== '' ? selectedBranch : initialBranch
  const effectiveEnvironment = selectedEnvironment ?? initialEnvironment
  const runningDeploymentId =
    environmentsQuery.data?.find((env) => env.id === effectiveEnvironment)
      ?.current_deployment_id ?? null
  const readsRunningImage =
    isOpen &&
    imageFromEnvironment &&
    isImageDeploy &&
    mode !== 'redeploy' &&
    runningDeploymentId != null
  const environmentImage = useQuery({
    ...getDeploymentOptions({
      path: {
        project_id: project.id,
        deployment_id: runningDeploymentId ?? 0,
      },
    }),
    enabled: readsRunningImage,
    select: (deployment) => deployment.metadata?.externalImageRef ?? undefined,
    retry: false,
  })
  // A disabled query still returns what is cached for its key, so redeploying
  // an older image must not pick up the running deployment's from the cache.
  const runningImage = readsRunningImage ? environmentImage.data : undefined
  // The running deployment may not have come from an image at all.
  const runningImageMissing =
    readsRunningImage && environmentImage.isSuccess && !runningImage
  const imageRefInput = editedImageRef ?? runningImage ?? imageRef ?? ''
  const runningImageFallback = imageRef
    ? t('redeploy.runningFallbackSaved')
    : t('redeploy.runningFallbackEnter')
  const normalizedCommit = selectedCommit.trim()
  const normalizedTag = selectedTag.trim()
  const commitFormatIsValid = isValidCommitSha(normalizedCommit)
  const tagHasValue = normalizedTag.length > 0
  const projectDetails = projectQuery.data ?? project
  const shouldLookUpGitReference = Boolean(
    projectDetails.git_provider_connection_id &&
    projectDetails.repo_owner &&
    projectDetails.repo_name
  )

  // A branch absent from the listing is a question, not an answer: providers
  // cap their branch listings, so `main` can be missing from the list of a
  // repository that has it. Confirm the name with the server's exact
  // single-branch lookup before saying anything about it.
  const branchMissingFromList = Boolean(
    effectiveBranch &&
    availableBranches.length > 0 &&
    !availableBranches.includes(effectiveBranch)
  )
  const publicRepository = parsePublicRepositoryUrl(projectDetails.git_url)
  // A name being typed is looked up once the user pauses, not per keystroke:
  // each lookup is a provider request, and every intermediate prefix would
  // flash "not found".
  const debouncedBranch = useDebounce(effectiveBranch, 350)
  const verifiedName = manualBranchEntry ? debouncedBranch : effectiveBranch
  const branchEditPending = verifiedName !== effectiveBranch
  const branchVerification = useBranchVerification({
    repoOwner: projectDetails.repo_owner || '',
    repoName: projectDetails.repo_name || '',
    connectionId: projectDetails.git_provider_connection_id || undefined,
    publicProvider: publicRepository?.provider ?? null,
    publicInstanceUrl: publicRepository?.instanceUrl,
    branch: verifiedName,
    enabled: branchMissingFromList && deploymentType === 'branch',
  })
  const branchChecking =
    branchVerification.status === 'checking' ||
    (branchEditPending && branchMissingFromList && deploymentType === 'branch')
  // The server answering 404 is one sound basis for saying the branch does
  // not exist; a listing the provider ran to the end is the other, since
  // nothing was left unread. While the lookup is in flight, say nothing.
  const branchNotFound =
    !branchEditPending &&
    (branchVerification.status === 'missing' ||
      (branchMissingFromList &&
        !branchListTruncated &&
        branchVerification.status !== 'found' &&
        branchVerification.status !== 'checking'))
  // Missing from a capped list and the lookup failed for a reason other than
  // 404 (rate limit, provider outage, a provider with no single-branch
  // endpoint): say the branch could not be verified, never that it is gone.
  // The confirmed-missing answer is what switches the field to free text; the
  // edits that follow keep it there (see `manualBranchEntry`).
  const entersManualBranchEntry =
    branchNotFound && deploymentType === 'branch' && !!selectedEnvironment
  useEffect(() => {
    if (entersManualBranchEntry) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setManualBranchEntry(true)
    }
  }, [entersManualBranchEntry])
  const showsManualBranchInput =
    deploymentType === 'branch' &&
    !!selectedEnvironment &&
    (manualBranchEntry || entersManualBranchEntry)
  const branchUnverified =
    !branchNotFound &&
    !branchEditPending &&
    branchMissingFromList &&
    branchListTruncated &&
    branchVerification.status === 'unverified'

  const repositoryQuery = useQuery({
    ...getRepositoryByNameOptions({
      path: {
        owner: projectDetails.repo_owner || '',
        name: projectDetails.repo_name || '',
      },
      query: {
        connection_id: projectDetails.git_provider_connection_id || 0,
      },
    }),
    enabled:
      isOpen &&
      mode === 'new' &&
      (deploymentType === 'commit' ||
        deploymentType === 'branch' ||
        (deploymentType === 'tag' && tagHasValue)) &&
      shouldLookUpGitReference,
  })

  const commitQuery = useQuery({
    ...checkCommitExistsOptions({
      path: {
        repository_id: repositoryQuery.data?.id || 0,
        commit_sha: commitToCheck,
      },
    }),
    enabled:
      isOpen &&
      deploymentType === 'commit' &&
      !!repositoryQuery.data?.id &&
      !!commitToCheck,
    retry: false,
  })

  const checkedCurrentCommit =
    !!commitToCheck && commitToCheck === normalizedCommit.toLowerCase()
  const commitIsVerified = Boolean(
    checkedCurrentCommit && commitQuery.data?.exists && commitQuery.data.commit
  )

  // The head commit comes from the listing when it holds the branch, and from
  // this dialog's own exact lookup otherwise: a branch past the listing cap,
  // or one typed in manual entry (where the listing is not even mounted),
  // gets its "Commit to deploy" preview once the provider confirms it. For a
  // branch the listing lacks, the details the selector last reported carry
  // only the SHA of its lookup at the time, and they outlive the selector
  // when manual entry unmounts it, so they are never consulted: the branch
  // may have been deleted and recreated at another commit since.
  const verifiedBranchSha =
    !branchEditPending &&
    branchVerification.status === 'found' &&
    branchVerification.branch?.name === effectiveBranch
      ? branchVerification.branch.commit_sha
      : null
  const selectedBranchCommitSha = branchMissingFromList
    ? verifiedBranchSha
    : branchCommitSha(availableBranchDetails, effectiveBranch)
  const branchCommitQuery = useQuery({
    ...checkCommitExistsOptions({
      path: {
        repository_id: repositoryQuery.data?.id || 0,
        commit_sha: selectedBranchCommitSha || '',
      },
    }),
    enabled:
      isOpen &&
      deploymentType === 'branch' &&
      !!repositoryQuery.data?.id &&
      !!selectedBranchCommitSha,
    retry: false,
  })

  const tagsQueryOptions = getTagsByRepositoryIdOptions({
    path: { repository_id: repositoryQuery.data?.id || 0 },
    query: { fresh: true },
  })
  const tagsQuery = useQuery({
    ...tagsQueryOptions,
    // The endpoint returns the repository's full tag list, but verification is
    // tied to one user-entered tag. Including it in the client query key forces
    // a new provider-backed check when the tag changes instead of reusing a
    // previously verified list for a different deployment decision.
    queryKeyHashFn: (queryKey) => hashKey([...queryKey, tagToCheck]),
    enabled:
      isOpen &&
      deploymentType === 'tag' &&
      !!repositoryQuery.data?.id &&
      !!tagToCheck,
    retry: false,
    staleTime: 0,
  })

  const checkedCurrentTag =
    !!tagToCheck && tagToCheck === normalizedTag && tagHasValue
  const matchingTag = checkedCurrentTag
    ? tagsQuery.data?.tags.find((tag) => tag.name === tagToCheck)
    : undefined

  const tagCommitQuery = useQuery({
    ...checkCommitExistsOptions({
      path: {
        repository_id: repositoryQuery.data?.id || 0,
        commit_sha: matchingTag?.commit_sha || '',
      },
    }),
    enabled:
      isOpen &&
      deploymentType === 'tag' &&
      !!repositoryQuery.data?.id &&
      !!matchingTag?.commit_sha,
    retry: false,
  })

  const tagIsVerified = Boolean(
    checkedCurrentTag &&
    !tagsQuery.isFetching &&
    matchingTag &&
    !tagCommitQuery.isFetching &&
    tagCommitQuery.data?.exists &&
    tagCommitQuery.data.commit
  )

  // Reset form state when modal opens or default values change
  useEffect(() => {
    if (isOpen) {
      // The dialog is controlled by its parent, so opening it is the boundary
      // where draft selections must be reset to the latest defaults.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedBranch('')
      setSelectedEnvironment(null)
      setManualBranchEntry(false)
      setSelectedCommit(defaultCommit || '')
      setSelectedTag(defaultTag || '')
      setDeploymentType(defaultType || 'branch')
      setEditedImageRef(null)
    }
  }, [isOpen, defaultCommit, defaultTag, defaultType])

  const handleEnvironmentChange = (value: string) => {
    const environmentId = value ? parseInt(value) : null
    setSelectedEnvironment(environmentId)
    setManualBranchEntry(false)

    if (!environmentId || !environmentsQuery.data || isImageDeploy) return

    const selectedEnv = environmentsQuery.data.find(
      (env: EnvironmentResponse) => env.id === environmentId
    )
    if (selectedEnv?.branch) {
      setDeploymentType('branch')
      setSelectedBranch(selectedEnv.branch)
    }
  }

  // Avoid issuing a provider API request for every character after the
  // minimum SHA length. Pasting or pausing on a syntactically valid SHA
  // resolves the commit details after a short debounce.
  useEffect(() => {
    const canCheckCommit =
      isOpen &&
      deploymentType === 'commit' &&
      shouldLookUpGitReference &&
      commitFormatIsValid
    const nextCommit = canCheckCommit ? normalizedCommit.toLowerCase() : ''

    const timeoutId = window.setTimeout(
      () => {
        setCommitToCheck(nextCommit)
      },
      canCheckCommit ? 350 : 0
    )

    return () => window.clearTimeout(timeoutId)
  }, [
    commitFormatIsValid,
    deploymentType,
    isOpen,
    normalizedCommit,
    shouldLookUpGitReference,
  ])

  // Tag names are matched case-sensitively against the provider's tag list.
  // Debouncing avoids flashing a not-found state while a tag is being typed.
  useEffect(() => {
    const canCheckTag =
      isOpen &&
      deploymentType === 'tag' &&
      shouldLookUpGitReference &&
      tagHasValue
    const nextTag = canCheckTag ? normalizedTag : ''

    const timeoutId = window.setTimeout(
      () => {
        setTagToCheck(nextTag)
      },
      canCheckTag ? 350 : 0
    )

    return () => window.clearTimeout(timeoutId)
  }, [
    deploymentType,
    isOpen,
    normalizedTag,
    shouldLookUpGitReference,
    tagHasValue,
  ])

  const validateCommit = (commit: string) => {
    return isValidCommitSha(commit)
  }

  const handleConfirm = async () => {
    // Image-based deployments only need an image and environment. In redeploy
    // mode the environment is fixed; in new mode the user picks it.
    if (isImageDeploy) {
      const envId =
        mode === 'redeploy' ? defaultEnvironment : effectiveEnvironment
      if (!envId) {
        toast.error(t('redeploy.noEnvDeploy'))
        return
      }
      const ref = imageRefInput.trim()
      if (!ref) {
        toast.error(t('redeploy.enterImageRef'))
        return
      }
      await submit({ environmentId: envId, imageRef: ref })
      return
    }

    if (isStaticRedeploy) {
      if (!defaultEnvironment) {
        toast.error(t('redeploy.noEnvRedeploy'))
        return
      }
      if (!staticBundleId) {
        toast.error(t('deployments.storedBundleUnavailable'))
        return
      }
      await submit({
        environmentId: defaultEnvironment,
        staticBundleId,
      })
      return
    }

    // In redeploy mode, use the default values directly
    if (mode === 'redeploy') {
      if (!defaultEnvironment) {
        toast.error(t('redeploy.noEnvRedeploy'))
        return
      }

      // Pin the deployment's own commit: a branch alone would rebuild
      // whatever the branch points at now, not what this deployment ran.
      const reference = redeployGitReference({
        type: defaultType || 'branch',
        branch: defaultBranch,
        commit: defaultCommit,
        tag: defaultTag,
      })
      if (!reference) {
        toast.error(t('redeploy.noRecordedCommit'))
        return
      }
      await submit({ ...reference, environmentId: defaultEnvironment })
      return
    }

    // In new mode, validate and use selected/effective values
    if (deploymentType === 'commit' && !validateCommit(selectedCommit)) {
      toast.error(t('redeploy.invalidCommitLength'))
      return
    }
    if (
      deploymentType === 'commit' &&
      shouldLookUpGitReference &&
      !commitIsVerified
    ) {
      toast.error(t('redeploy.waitCommitVerify'))
      return
    }
    if (deploymentType === 'tag' && !tagHasValue) {
      toast.error(t('redeploy.enterTagName'))
      return
    }
    if (
      deploymentType === 'tag' &&
      shouldLookUpGitReference &&
      !tagIsVerified
    ) {
      toast.error(t('redeploy.waitTagVerify'))
      return
    }
    if (!effectiveEnvironment) {
      return
    }

    const environmentExists = environmentsQuery.data?.some(
      (env: EnvironmentResponse) => env.id === effectiveEnvironment
    )
    if (!environmentExists) {
      toast.error(t('redeploy.invalidEnvSelected'))
      return
    }

    await submit({
      branch: deploymentType === 'branch' ? effectiveBranch : undefined,
      commit:
        deploymentType === 'commit'
          ? normalizedCommit.toLowerCase()
          : deploymentType === 'tag'
            ? tagCommitQuery.data?.commit?.sha.toLowerCase()
            : undefined,
      tag: deploymentType === 'tag' ? normalizedTag : undefined,
      environmentId: effectiveEnvironment,
    })
  }

  // Get environment name for redeploy mode
  const environmentName =
    environmentsQuery.data?.find(
      (env: EnvironmentResponse) => env.id === defaultEnvironment
    )?.name ||
    environmentsQuery.data?.find(
      (env: EnvironmentResponse) => env.id === defaultEnvironment
    )?.slug

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeDialog()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>
            {mode === 'redeploy'
              ? t('redeploy.titleRedeploy')
              : t('redeploy.titleNew')}
          </DialogTitle>
        </DialogHeader>

        {submissionError && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="space-y-2">
              <p>{submissionError.message}</p>
              {submissionError.setupPath && (
                <Link
                  to={submissionError.setupPath}
                  onClick={closeDialog}
                  className="inline-block font-medium underline underline-offset-4"
                >
                  {t('redeploy.connectRepository')}
                </Link>
              )}
            </AlertDescription>
          </Alert>
        )}

        {isImageDeploy ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {mode === 'redeploy'
                ? t('redeploy.imageRedeployDesc')
                : t('redeploy.imageNewDesc')}
            </p>
            <div className="space-y-2">
              <Label htmlFor="redeploy-image-ref">
                {t('deployments.imageRefLabel')}
              </Label>
              <Input
                id="redeploy-image-ref"
                placeholder="ghcr.io/org/app:v1.2.3"
                value={imageRefInput}
                disabled={isLoading}
                onChange={(e) => setEditedImageRef(e.target.value)}
                className="font-mono text-sm"
              />
              {readsRunningImage && environmentImage.isError && (
                <p role="status" className="text-sm text-muted-foreground">
                  {t('redeploy.runningImageLoadError', {
                    fallback: runningImageFallback,
                  })}
                </p>
              )}
              {runningImageMissing && (
                <p role="status" className="text-sm text-muted-foreground">
                  {t('redeploy.runningImageMissing', {
                    fallback: runningImageFallback,
                  })}
                </p>
              )}
            </div>
            {mode === 'redeploy' ? (
              <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 rounded-md border bg-muted/50 p-4">
                <div className="text-sm font-medium">
                  {t('redeploy.environmentColon')}
                </div>
                <div className="text-sm">
                  {environmentName || t('redeploy.loadingEllipsis')}
                </div>
              </div>
            ) : null}
            {mode !== 'redeploy' && (
              <div className="space-y-2">
                <Label htmlFor="image-environment">
                  {t('deployments.environmentLabel')}
                </Label>
                <Select
                  value={effectiveEnvironment?.toString() || ''}
                  onValueChange={handleEnvironmentChange}
                  disabled={environmentsQuery.isLoading}
                >
                  <SelectTrigger id="image-environment">
                    <SelectValue
                      placeholder={
                        environmentsQuery.isLoading
                          ? t('redeploy.loadingEllipsis')
                          : t('projectBar.selectEnvironment')
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {environmentsQuery.data?.map((env: EnvironmentResponse) => (
                      <SelectItem key={env.id} value={env.id.toString()}>
                        {env.name || env.slug}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <DialogFooter>
              <Button
                variant="outline"
                onClick={closeDialog}
                disabled={isLoading}
              >
                {t('common.cancel')}
              </Button>
              <Button
                onClick={handleConfirm}
                disabled={
                  isLoading ||
                  environmentImage.isFetching ||
                  !imageRefInput.trim() ||
                  (mode === 'redeploy'
                    ? !defaultEnvironment
                    : !effectiveEnvironment)
                }
              >
                {isLoading
                  ? mode === 'redeploy'
                    ? t('redeploy.redeploying')
                    : t('deployments.deploying')
                  : mode === 'redeploy'
                    ? t('deployments.redeployAction')
                    : t('projectBar.deploy')}
              </Button>
            </DialogFooter>
          </div>
        ) : isStaticRedeploy ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {t('redeploy.staticRedeployDesc')}
            </p>
            <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 rounded-md border bg-muted/50 p-4">
              <div className="text-sm font-medium">
                {t('redeploy.sourceColon')}
              </div>
              <div className="text-sm">{t('redeploy.staticBundleValue')}</div>
              <div className="text-sm font-medium">
                {t('redeploy.environmentColon')}
              </div>
              <div className="text-sm">
                {environmentName || t('redeploy.loadingEllipsis')}
              </div>
            </div>
            {!staticBundleId && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  {t('redeploy.staticBundleMissingAlert')}
                </AlertDescription>
              </Alert>
            )}
            <DialogFooter>
              <Button
                variant="outline"
                onClick={closeDialog}
                disabled={isLoading}
              >
                {t('common.cancel')}
              </Button>
              <Button
                onClick={handleConfirm}
                disabled={isLoading || !defaultEnvironment || !staticBundleId}
              >
                {isLoading
                  ? t('redeploy.redeploying')
                  : t('deployments.redeployAction')}
              </Button>
            </DialogFooter>
          </div>
        ) : isUnsupportedRedeploy ? (
          <div className="space-y-4">
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                {sourceType === 'uploaded_source'
                  ? t('redeploy.uploadedUnsupported')
                  : t('redeploy.manualUnsupported')}
              </AlertDescription>
            </Alert>
            <DialogFooter>
              <Button variant="outline" onClick={closeDialog}>
                {t('common.close')}
              </Button>
              <Button asChild>
                <Link
                  onClick={closeDialog}
                  to={
                    sourceType === 'uploaded_source'
                      ? `/projects/${project.slug}/drop`
                      : `/projects/${project.slug}/deployments?deploy=true`
                  }
                >
                  {sourceType === 'uploaded_source'
                    ? t('serviceLinkPrompt.uploadSourceAgain')
                    : t('redeploy.startNewDeployment')}
                </Link>
              </Button>
            </DialogFooter>
          </div>
        ) : mode === 'redeploy' ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {t('redeploy.redeployConfigIntro')}
            </p>
            <div className="space-y-3 border rounded-md p-4 bg-muted/50">
              <div className="grid grid-cols-2 gap-2">
                <div className="text-sm font-medium">
                  {t('redeploy.deployFromColon')}
                </div>
                <div className="text-sm">
                  {defaultType === 'branch' && (
                    <span className="font-mono">{defaultBranch || 'N/A'}</span>
                  )}
                  {defaultType === 'commit' && (
                    <span className="font-mono">{defaultCommit || 'N/A'}</span>
                  )}
                  {defaultType === 'tag' && (
                    <span className="font-mono">{defaultTag || 'N/A'}</span>
                  )}
                </div>

                <div className="text-sm font-medium">
                  {t('redeploy.typeColon')}
                </div>
                <div className="text-sm capitalize">
                  {defaultType === 'branch'
                    ? t('redeploy.tabBranch')
                    : defaultType === 'commit'
                      ? t('redeploy.tabCommit')
                      : defaultType === 'tag'
                        ? t('redeploy.tabTag')
                        : defaultType}
                </div>

                {/* Show commit hash if available */}
                {defaultCommit && (
                  <>
                    <div className="text-sm font-medium">
                      {t('redeploy.commitColon')}
                    </div>
                    <div className="text-sm font-mono text-muted-foreground">
                      {defaultCommit.substring(0, 7)}
                    </div>
                  </>
                )}

                <div className="text-sm font-medium">
                  {t('redeploy.environmentColon')}
                </div>
                <div className="text-sm">
                  {environmentName || t('redeploy.loadingEllipsis')}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={closeDialog}
                disabled={isLoading}
              >
                {t('common.cancel')}
              </Button>
              <Button
                onClick={handleConfirm}
                disabled={isLoading || !defaultEnvironment}
              >
                {isLoading
                  ? t('redeploy.redeploying')
                  : t('deployments.redeployAction')}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          /* Full form for new deployment mode */
          <>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>{t('redeploy.deployFromLabel')}</Label>
                <Tabs
                  value={deploymentType}
                  onValueChange={(v) =>
                    setDeploymentType(v as 'branch' | 'commit' | 'tag')
                  }
                >
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="branch" icon={GitBranch}>
                      {t('redeploy.tabBranch')}
                    </TabsTrigger>
                    <TabsTrigger value="commit" icon={GitCommitHorizontal}>
                      {t('redeploy.tabCommit')}
                    </TabsTrigger>
                    <TabsTrigger value="tag" icon={Tag}>
                      {t('redeploy.tabTag')}
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="branch" className="space-y-2">
                    {branchNotFound && (
                      <Alert className="border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30">
                        <AlertTriangle className="h-4 w-4 text-amber-700 dark:text-amber-600" />
                        <AlertDescription className="flex items-center justify-between gap-3 text-amber-800 dark:text-amber-400">
                          <span>
                            {t('redeploy.branchNotFound', {
                              branch: effectiveBranch,
                            })}
                          </span>
                          {/* A branch created upstream since the lookup is
                              found by asking again, without retyping it. */}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="shrink-0"
                            disabled={isLoading}
                            onClick={() => void branchVerification.refresh()}
                          >
                            {t('redeploy.checkAgain')}
                          </Button>
                        </AlertDescription>
                      </Alert>
                    )}
                    {branchUnverified && (
                      <Alert className="border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30">
                        <AlertTriangle className="h-4 w-4 text-amber-700 dark:text-amber-600" />
                        <AlertDescription className="flex items-center justify-between gap-3 text-amber-800 dark:text-amber-400">
                          <span>
                            {t('redeploy.branchUnverified', {
                              branch: effectiveBranch,
                              count: availableBranches.length,
                            })}
                          </span>
                          {/* The only retry while the field is free text:
                              the combobox and its refresh control are not
                              shown then. */}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="shrink-0"
                            disabled={isLoading}
                            onClick={() => void branchVerification.refresh()}
                          >
                            {t('redeploy.checkAgain')}
                          </Button>
                        </AlertDescription>
                      </Alert>
                    )}
                    {/* A branch missing from the list is not a reason to drop
                        to free text: the list may simply be capped, and the
                        combobox already offers the current branch plus a
                        "use this exact ref" row. Free text is only for a
                        branch the server has confirmed is gone. */}
                    {showsManualBranchInput ? (
                      <div className="space-y-2">
                        <Input
                          value={effectiveBranch}
                          onChange={(e) => setSelectedBranch(e.target.value)}
                          placeholder={t('redeploy.enterBranchPlaceholder')}
                          disabled={isLoading}
                        />
                      </div>
                    ) : (
                      <BranchSelector
                        repoOwner={projectQuery.data?.repo_owner || ''}
                        repoName={projectQuery.data?.repo_name || ''}
                        connectionId={
                          projectQuery.data?.git_provider_connection_id ||
                          undefined
                        }
                        gitUrl={projectQuery.data?.git_url}
                        // Only a placeholder hint: the "default" badge comes
                        // from the server's `is_default`, never from the
                        // environment's branch.
                        defaultBranch={projectQuery.data?.main_branch}
                        value={effectiveBranch}
                        onChange={(branch) => {
                          setSelectedBranch(branch)
                        }}
                        onBranchesLoaded={(branches) =>
                          setAvailableBranches(branches)
                        }
                        onBranchDetailsLoaded={setAvailableBranchDetails}
                        onBranchListingLoaded={({ truncated }) =>
                          setBranchListTruncated(truncated)
                        }
                        verification={branchVerification}
                        disabled={isLoading}
                      />
                    )}
                    <div id="branch-lookup-status" aria-live="polite">
                      {branchChecking && (
                        <div className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2.5 text-sm text-muted-foreground">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          {t('redeploy.checkingBranch', {
                            branch: effectiveBranch,
                          })}
                        </div>
                      )}
                      {selectedBranchCommitSha && shouldLookUpGitReference && (
                        <>
                          {(repositoryQuery.isLoading ||
                            branchCommitQuery.isLoading) &&
                            !repositoryQuery.isError && (
                              <div className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2.5 text-sm text-muted-foreground">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                {t('redeploy.loadingHeadCommit')}
                              </div>
                            )}

                          {(repositoryQuery.isError ||
                            branchCommitQuery.isError) && (
                            <Alert variant="destructive">
                              <AlertTriangle className="h-4 w-4" />
                              <AlertDescription className="flex items-center justify-between gap-3">
                                <span>{t('redeploy.commitLoadError')}</span>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="shrink-0"
                                  onClick={() => {
                                    if (repositoryQuery.isError) {
                                      void repositoryQuery.refetch()
                                    } else {
                                      void branchCommitQuery.refetch()
                                    }
                                  }}
                                >
                                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                                  {t('common.retry')}
                                </Button>
                              </AlertDescription>
                            </Alert>
                          )}

                          {branchCommitQuery.data &&
                            !branchCommitQuery.data.exists && (
                              <Alert variant="destructive">
                                <AlertTriangle className="h-4 w-4" />
                                <AlertDescription>
                                  {t('redeploy.headCommitNotFoundPrefix', {
                                    branch: effectiveBranch,
                                  })}
                                  <span className="font-medium">
                                    {projectDetails.repo_owner}/
                                    {projectDetails.repo_name}
                                  </span>
                                  {t('redeploy.headCommitNotFoundSuffix')}
                                </AlertDescription>
                              </Alert>
                            )}

                          {branchCommitQuery.data?.exists &&
                            branchCommitQuery.data.commit && (
                              <CommitDetailsCard
                                commit={branchCommitQuery.data.commit}
                                label={t('redeploy.commitToDeploy')}
                                reference={effectiveBranch}
                                referenceType="branch"
                              />
                            )}
                        </>
                      )}
                    </div>
                  </TabsContent>
                  <TabsContent value="commit" className="space-y-3">
                    <div className="space-y-1.5">
                      <Input
                        value={selectedCommit}
                        onChange={(e) => setSelectedCommit(e.target.value)}
                        placeholder={t('redeploy.enterCommitPlaceholder')}
                        spellCheck={false}
                        autoComplete="off"
                        className="font-mono"
                        aria-invalid={
                          normalizedCommit.length > 0 && !commitFormatIsValid
                        }
                        aria-describedby="commit-lookup-status"
                      />
                      {normalizedCommit.length > 0 && !commitFormatIsValid && (
                        <p className="text-xs text-destructive">
                          {t('redeploy.commitFormatHint')}
                        </p>
                      )}
                    </div>

                    <div id="commit-lookup-status" aria-live="polite">
                      {commitFormatIsValid && shouldLookUpGitReference && (
                        <>
                          {(repositoryQuery.isLoading ||
                            !checkedCurrentCommit ||
                            commitQuery.isLoading) &&
                            !repositoryQuery.isError && (
                              <div className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2.5 text-sm text-muted-foreground">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                {t('redeploy.checkingCommit')}
                              </div>
                            )}

                          {(repositoryQuery.isError || commitQuery.isError) && (
                            <Alert variant="destructive">
                              <AlertTriangle className="h-4 w-4" />
                              <AlertDescription className="flex items-center justify-between gap-3">
                                <span>{t('redeploy.commitLoadError')}</span>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="shrink-0"
                                  onClick={() => {
                                    if (repositoryQuery.isError) {
                                      void repositoryQuery.refetch()
                                    } else {
                                      void commitQuery.refetch()
                                    }
                                  }}
                                >
                                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                                  {t('common.retry')}
                                </Button>
                              </AlertDescription>
                            </Alert>
                          )}

                          {checkedCurrentCommit &&
                            commitQuery.data &&
                            !commitQuery.data.exists && (
                              <Alert variant="destructive">
                                <AlertTriangle className="h-4 w-4" />
                                <AlertDescription>
                                  {t('redeploy.commitNotFoundPrefix')}
                                  <span className="font-medium">
                                    {projectDetails.repo_owner}/
                                    {projectDetails.repo_name}
                                  </span>
                                  .
                                </AlertDescription>
                              </Alert>
                            )}

                          {commitIsVerified && commitQuery.data?.commit && (
                            <CommitDetailsCard
                              commit={commitQuery.data.commit}
                              label={t('redeploy.commitFound')}
                            />
                          )}
                        </>
                      )}
                    </div>
                  </TabsContent>
                  <TabsContent value="tag" className="space-y-3">
                    <div className="space-y-1.5">
                      <Input
                        value={selectedTag}
                        onChange={(e) => setSelectedTag(e.target.value)}
                        placeholder={t('redeploy.enterTagPlaceholder')}
                        spellCheck={false}
                        autoComplete="off"
                        className="font-mono"
                        aria-invalid={selectedTag.length > 0 && !tagHasValue}
                        aria-describedby="tag-lookup-status"
                      />
                      {selectedTag.length > 0 && !tagHasValue && (
                        <p className="text-xs text-destructive">
                          {t('redeploy.tagEmptyHint')}
                        </p>
                      )}
                    </div>

                    <div id="tag-lookup-status" aria-live="polite">
                      {tagHasValue && shouldLookUpGitReference && (
                        <>
                          {(repositoryQuery.isLoading ||
                            !checkedCurrentTag ||
                            tagsQuery.isFetching ||
                            (!!matchingTag && tagCommitQuery.isFetching)) &&
                            !repositoryQuery.isError &&
                            !tagsQuery.isError &&
                            !tagCommitQuery.isError && (
                              <div className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2.5 text-sm text-muted-foreground">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                {t('redeploy.checkingTag')}
                              </div>
                            )}

                          {(repositoryQuery.isError ||
                            tagsQuery.isError ||
                            tagCommitQuery.isError) && (
                            <Alert variant="destructive">
                              <AlertTriangle className="h-4 w-4" />
                              <AlertDescription className="flex items-center justify-between gap-3">
                                <span>{t('redeploy.tagLoadError')}</span>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="shrink-0"
                                  onClick={() => {
                                    if (repositoryQuery.isError) {
                                      void repositoryQuery.refetch()
                                    } else if (tagsQuery.isError) {
                                      void tagsQuery.refetch()
                                    } else {
                                      void tagCommitQuery.refetch()
                                    }
                                  }}
                                >
                                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                                  {t('common.retry')}
                                </Button>
                              </AlertDescription>
                            </Alert>
                          )}

                          {checkedCurrentTag &&
                            tagsQuery.data &&
                            !matchingTag && (
                              <Alert variant="destructive">
                                <AlertTriangle className="h-4 w-4" />
                                <AlertDescription>
                                  {t('redeploy.tagNotFoundPrefix', {
                                    tag: normalizedTag,
                                  })}
                                  <span className="font-medium">
                                    {projectDetails.repo_owner}/
                                    {projectDetails.repo_name}
                                  </span>
                                  {t('redeploy.tagNotFoundSuffix')}
                                </AlertDescription>
                              </Alert>
                            )}

                          {checkedCurrentTag &&
                            matchingTag &&
                            tagCommitQuery.data &&
                            !tagCommitQuery.data.exists && (
                              <Alert variant="destructive">
                                <AlertTriangle className="h-4 w-4" />
                                <AlertDescription>
                                  {t('redeploy.tagCommitNotFound', {
                                    tag: normalizedTag,
                                  })}
                                </AlertDescription>
                              </Alert>
                            )}

                          {tagIsVerified && tagCommitQuery.data?.commit && (
                            <CommitDetailsCard
                              commit={tagCommitQuery.data.commit}
                              label={t('redeploy.tagFound')}
                              reference={normalizedTag}
                            />
                          )}
                        </>
                      )}
                    </div>
                  </TabsContent>
                </Tabs>
              </div>

              <div className="space-y-2">
                <Label htmlFor="environment">
                  {t('deployments.environmentLabel')}
                </Label>
                <Select
                  value={effectiveEnvironment?.toString() || ''}
                  onValueChange={handleEnvironmentChange}
                  disabled={environmentsQuery.isLoading}
                >
                  <SelectTrigger id="environment">
                    <SelectValue
                      placeholder={
                        environmentsQuery.isLoading
                          ? t('redeploy.loadingEllipsis')
                          : t('projectBar.selectEnvironment')
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {environmentsQuery.data?.map((env: EnvironmentResponse) => (
                      <SelectItem key={env.id} value={env.id.toString()}>
                        {env.name || env.slug}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={closeDialog}>
                {t('common.cancel')}
              </Button>
              <Button
                onClick={handleConfirm}
                disabled={
                  isLoading ||
                  !effectiveEnvironment ||
                  environmentsQuery.isLoading ||
                  (deploymentType === 'commit' &&
                    (!commitFormatIsValid ||
                      (shouldLookUpGitReference && !commitIsVerified))) ||
                  (deploymentType === 'tag' &&
                    (!tagHasValue ||
                      (shouldLookUpGitReference && !tagIsVerified)))
                }
              >
                {isLoading
                  ? t('deployments.deploying')
                  : t('projectBar.deploy')}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
