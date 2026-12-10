// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { client } from '@/api/client/client.gen'
import {
  getRepositoryBranchesOptions,
  getRepositoryPresetLiveOptions,
} from '@/api/client/@tanstack/react-query.gen'
import type { RepositoryResponse } from '@/api/client/types.gen'
import { LeftOut, StartChoice } from '@/components/imports/ImportPlanScope'
import { ImportResult } from '@/components/imports/ImportResult'
import {
  canImportAsChosen,
  getOutcomeTitle,
  importOutcome,
  type CreatePlanResponse,
  type DiscoverWorkloadsResponse,
  type ExecuteImportResponse,
  type ImportSource,
  type ImportSourceInfo,
  type WorkloadDescriptor,
} from '@/components/imports/import-outcome'
import { SourceLogo } from '@/components/imports/SourceLogo'
import { BranchSelector } from '@/components/deployments/BranchSelector'
import { RepositorySelector } from '@/components/repository/RepositorySelector'
import { FrameworkSelector } from '@/components/project/FrameworkSelector'
import { MaskedValue } from '@/components/ui/masked-value'
import { shouldMaskValue } from '@/lib/masking'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Container,
  FileCode,
  Filter,
  GitBranch,
  Loader2,
  Package,
  Search,
  Server,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { getProject } from '@/api/client'
import { useEnterSubmit } from '@/hooks/useEnterSubmit'
import { useI18n, type TranslationKey } from '@/i18n'

type WizardStep =
  | 'select-source'
  | 'discover-workloads'
  | 'select-repository'
  | 'configure-project'
  | 'review-plan'
  | 'execute'

interface ImportWizardProps {
  onCancel?: () => void
  className?: string
  /** Preselect a platform (backend source id, e.g. "coolify") — used by
   *  onboarding deep links. Unknown values simply leave nothing selected. */
  initialSource?: string
}

/// Per-source credential inputs. Sources absent from this map (docker) need
/// no credentials; `kubeconfig` sources use a textarea into credentials.extra.
const SOURCE_CREDENTIALS: Record<
  string,
  {
    fields: Array<'base_url' | 'token' | 'kubeconfig' | 'deploy_yml'>
    baseUrlPlaceholder?: string
    tokenHelpKey?: TranslationKey
    /** Source ships a self-signed cert by default (e.g. Portainer's :9443) —
     *  show an explicit opt-out checkbox instead of silently trusting it. */
    allowSkipTlsVerify?: boolean
  }
> = {
  coolify: {
    fields: ['base_url', 'token'],
    baseUrlPlaceholder: 'http://your-coolify-server:8000',
    tokenHelpKey: 'importWizard.credentials.help.coolify',
  },
  dokploy: {
    fields: ['base_url', 'token'],
    baseUrlPlaceholder: 'http://your-dokploy-server:3000',
    tokenHelpKey: 'importWizard.credentials.help.dokploy',
  },
  caprover: {
    fields: ['base_url', 'token'],
    baseUrlPlaceholder: 'http://your-caprover-server:3000',
    tokenHelpKey: 'importWizard.credentials.help.caprover',
  },
  portainer: {
    fields: ['base_url', 'token'],
    baseUrlPlaceholder: 'https://your-portainer-host:9443',
    tokenHelpKey: 'importWizard.credentials.help.portainer',
    allowSkipTlsVerify: true,
  },
  kamal: {
    fields: ['deploy_yml'],
    tokenHelpKey: 'importWizard.credentials.help.kamal',
  },
  kubernetes: {
    fields: ['kubeconfig'],
    tokenHelpKey: 'importWizard.credentials.help.kubernetes',
  },
  vercel: { fields: ['token'] },
  railway: { fields: ['token'] },
  netlify: { fields: ['token'] },
  render: { fields: ['token'] },
  fly: { fields: ['token'] },
}

const STEP_CONFIG: Record<
  WizardStep,
  {
    titleKey: TranslationKey
    descriptionKey: TranslationKey
    icon: typeof Server
  }
> = {
  'select-source': {
    titleKey: 'importWizard.step.selectSource.title',
    descriptionKey: 'importWizard.step.selectSource.description',
    icon: Server,
  },
  'discover-workloads': {
    titleKey: 'importWizard.step.discoverWorkloads.title',
    descriptionKey: 'importWizard.step.discoverWorkloads.description',
    icon: Container,
  },
  'select-repository': {
    titleKey: 'importWizard.step.selectRepository.title',
    descriptionKey: 'importWizard.step.selectRepository.description',
    icon: GitBranch,
  },
  'configure-project': {
    titleKey: 'importWizard.step.configureProject.title',
    descriptionKey: 'importWizard.step.configureProject.description',
    icon: FileCode,
  },
  'review-plan': {
    titleKey: 'importWizard.step.reviewPlan.title',
    descriptionKey: 'importWizard.step.reviewPlan.description',
    icon: FileCode,
  },
  execute: {
    titleKey: 'importWizard.step.execute.title',
    descriptionKey: 'importWizard.step.execute.description',
    icon: Package,
  },
}

export function ImportWizard({
  onCancel,
  className,
  initialSource,
}: ImportWizardProps) {
  const { t, tPlural } = useI18n()
  const navigate = useNavigate()

  // State management
  const [currentStep, setCurrentStep] = useState<WizardStep>('select-source')
  const [selectedSource, setSelectedSource] = useState<ImportSource | null>(
    (initialSource as ImportSource) ?? null
  )
  const [selectedWorkload, setSelectedWorkload] =
    useState<WorkloadDescriptor | null>(null)
  // Source credentials (kept in memory only — sent per-request, never stored)
  const [credentialBaseUrl, setCredentialBaseUrl] = useState('')
  const [credentialToken, setCredentialToken] = useState('')
  const [credentialKubeconfig, setCredentialKubeconfig] = useState('')
  const [credentialDeployYml, setCredentialDeployYml] = useState('')
  const [credentialSkipTlsVerify, setCredentialSkipTlsVerify] = useState(false)
  const [selectedRepository, setSelectedRepository] =
    useState<RepositoryResponse | null>(null)
  const [selectedConnectionId, setSelectedConnectionId] = useState<
    number | null
  >(null)
  const [selectedPreset, setSelectedPreset] = useState<string>('')
  const [selectedBranch, setSelectedBranch] = useState<string>('')
  const [rootDirectory, setRootDirectory] = useState<string>('./')
  const [projectName, setProjectName] = useState<string>('')
  const [importPlan, setImportPlan] = useState<CreatePlanResponse | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)
  // Whether executing the import starts the application. Kept when a plan is
  // rebuilt: having asked not to start it must not be undone by going back.
  const [startApplication, setStartApplication] = useState(true)

  // Workload filtering state
  const [workloadSearchTerm, setWorkloadSearchTerm] = useState('')
  const [workloadStatusFilter, setWorkloadStatusFilter] =
    useState<string>('all')
  const [workloadTypeFilter, setWorkloadTypeFilter] = useState<string>('all')
  const [showExtendedFilters, setShowExtendedFilters] = useState(false)

  // Fetch available sources
  const { data: sources, isLoading: sourcesLoading } = useQuery<
    ImportSourceInfo[]
  >({
    queryKey: [{ _id: 'listImportSources' }],
    queryFn: async ({ signal }) => {
      const { data } = await client.get<ImportSourceInfo[], unknown, true>({
        url: '/imports/sources',
        signal,
        throwOnError: true,
      })
      return data
    },
  })

  // Fetch repository presets when repository and branch are selected
  const {
    data: presetData,
    isLoading: presetLoading,
    error: presetError,
  } = useQuery({
    ...getRepositoryPresetLiveOptions({
      path: { repository_id: selectedRepository?.id || 0 },
      query: { branch: selectedBranch || undefined },
    }),
    enabled:
      !!selectedRepository?.id &&
      !!selectedBranch &&
      currentStep === 'configure-project',
  })

  // Fetch branches when repository is selected
  const { data: branchesData } = useQuery({
    ...getRepositoryBranchesOptions({
      query: { connection_id: selectedConnectionId || 0 },
      path: {
        owner: selectedRepository?.owner || '',
        repo: selectedRepository?.name || '',
      },
    }),
    enabled:
      !!selectedRepository &&
      !!selectedConnectionId &&
      currentStep === 'configure-project',
  })

  // Compute the default preset value based on preset data (similar to ProjectConfigurator)
  const defaultPresetValue = useMemo(() => {
    if (!presetData) return null

    // New schema: use presets array
    if (presetData.presets && presetData.presets.length > 0) {
      const firstPreset = presetData.presets[0]
      const presetName = firstPreset.preset || 'custom'
      const presetPath = firstPreset.path || './'
      return {
        value: `${presetName}::${presetPath}`,
        rootDir: presetPath,
      }
    }
    // Fallback: use 'custom' as default
    return {
      value: 'custom',
      rootDir: './',
    }
  }, [presetData])

  // Auto-set preset and directory when preset data loads or branch changes
  useEffect(() => {
    if (defaultPresetValue) {
      const timeoutId = setTimeout(() => {
        setSelectedPreset(defaultPresetValue.value)
        setRootDirectory(defaultPresetValue.rootDir)
      }, 0)
      return () => clearTimeout(timeoutId)
    }
  }, [defaultPresetValue, selectedBranch])

  // Auto-set default branch when branches load
  useEffect(() => {
    if (branchesData?.branches && !selectedBranch) {
      const defaultBranch =
        branchesData.branches.find((b: any) => b.is_default) ||
        branchesData.branches[0]
      if (defaultBranch) {
        const timeoutId = setTimeout(() => {
          setSelectedBranch(defaultBranch.name)
        }, 0)
        return () => clearTimeout(timeoutId)
      }
    }
  }, [branchesData, selectedBranch])

  // Compute the default source (first available source)
  const defaultSource = useMemo(() => {
    if (!sources || sources.length === 0) return null
    const firstAvailableSource = sources.find(
      (source: ImportSourceInfo) => source.available
    )
    return firstAvailableSource?.source || sources[0]?.source || null
  }, [sources])

  // Auto-select the first source when sources are loaded (one-time initialization)
  useEffect(() => {
    if (defaultSource && !selectedSource) {
      // Use setTimeout to avoid setState during render
      const timeoutId = setTimeout(() => {
        setSelectedSource(defaultSource)
      }, 0)
      return () => clearTimeout(timeoutId)
    }
  }, [defaultSource, selectedSource])

  // Auto-set project name based on repository when configure step loads
  useEffect(() => {
    if (
      currentStep === 'configure-project' &&
      selectedRepository &&
      !projectName
    ) {
      // Use setTimeout to avoid setState during render
      const timeoutId = setTimeout(() => {
        setProjectName(selectedRepository.name || '')
      }, 0)
      return () => clearTimeout(timeoutId)
    }
  }, [currentStep, selectedRepository, projectName])

  // Discover workloads mutation
  const discoverMutation = useMutation({
    mutationFn: async (input: {
      body: {
        source: ImportSource
        credentials?: {
          base_url: string | null
          token: string | null
          team_id: null
          extra: Record<string, string>
        }
      }
    }) => {
      const { data } = await client.post<
        DiscoverWorkloadsResponse,
        unknown,
        true
      >({
        url: '/imports/discover',
        body: input.body,
        headers: { 'Content-Type': 'application/json' },
        throwOnError: true,
      })
      return data
    },
    meta: {
      errorTitle: t('importWizard.toast.discoverFailed'),
    },
    onSuccess: (data) => {
      toast.success(
        tPlural(
          data.workloads.length,
          'importWizard.discover.found.one',
          'importWizard.discover.found.other'
        )
      )
      setCurrentStep('discover-workloads')
    },
  })

  // Filter workloads based on search term and filters
  const filteredWorkloads = useMemo(() => {
    if (!discoverMutation.data?.workloads) return []

    let filtered = discoverMutation.data.workloads

    // Apply search filter
    if (workloadSearchTerm) {
      const term = workloadSearchTerm.toLowerCase()
      filtered = filtered.filter(
        (w) =>
          w.name?.toLowerCase().includes(term) ||
          w.id?.toLowerCase().includes(term) ||
          w.image?.toLowerCase().includes(term)
      )
    }

    // Apply status filter
    if (workloadStatusFilter !== 'all') {
      filtered = filtered.filter((w) => w.status === workloadStatusFilter)
    }

    // Apply type filter
    if (workloadTypeFilter !== 'all') {
      filtered = filtered.filter((w) => w.workload_type === workloadTypeFilter)
    }

    return filtered
  }, [
    discoverMutation.data,
    workloadSearchTerm,
    workloadStatusFilter,
    workloadTypeFilter,
  ])

  // Get unique statuses and types from workloads for filter options
  const workloadFilters = useMemo(() => {
    if (!discoverMutation.data?.workloads) {
      return { statuses: [], types: [] }
    }

    const statuses = [
      ...new Set(discoverMutation.data.workloads.map((w) => w.status)),
    ]
    const types = [
      ...new Set(discoverMutation.data.workloads.map((w) => w.workload_type)),
    ]

    return { statuses, types }
  }, [discoverMutation.data])

  // Create plan mutation
  const createPlanMut = useMutation({
    mutationFn: async (input: {
      body: {
        source: ImportSource
        workload_id: string
        repository_id: number | null
        credentials?: {
          base_url: string | null
          token: string | null
          team_id: null
          extra: Record<string, string>
        }
      }
    }) => {
      const { data } = await client.post<CreatePlanResponse, unknown, true>({
        url: '/imports/plan',
        body: input.body,
        headers: { 'Content-Type': 'application/json' },
        throwOnError: true,
      })
      return data
    },
    meta: {
      errorTitle: t('importWizard.toast.createPlanFailed'),
    },
    onSuccess: (data) => {
      setImportPlan(data)
      setSessionId(data.session_id) // Save session_id from plan response
      setCurrentStep('review-plan')
      if (data.can_execute) {
        toast.success(t('importWizard.toast.planCreated'))
      } else {
        toast.warning(t('importWizard.toast.planHasIssues'), {
          description: t('importWizard.toast.planHasIssuesDesc'),
        })
      }
    },
  })

  const openProject = async (projectId: number) => {
    try {
      // Fetch the project to get the slug
      const { data: project } = await getProject({ path: { id: projectId } })
      navigate(project ? `/projects/${project.slug}` : '/projects')
    } catch {
      toast.error(t('importWizard.toast.fetchServiceFailed'), {
        description: t('importWizard.toast.redirectingToProjects'),
      })
      setTimeout(() => {
        navigate('/projects')
      }, 1500)
    }
  }

  // Execute import mutation - synchronous execution
  const executeImportMut = useMutation({
    mutationFn: async (input: {
      body: {
        session_id: string
        preset: string
        directory: string
        main_branch: string
        project_name: string
        dry_run: boolean
        start: boolean
      }
    }) => {
      const { data } = await client.post<ExecuteImportResponse, unknown, true>({
        url: '/imports/execute',
        body: input.body,
        headers: { 'Content-Type': 'application/json' },
        throwOnError: true,
      })
      return data
    },
    meta: {
      errorTitle: t('importWizard.toast.executeFailed'),
    },
    onSuccess: async (data) => {
      // Import is synchronous, so this is the final result. Only a running
      // application is a finished migration: the others stay on the result,
      // which says what to do next.
      setCurrentStep('execute')
      const outcome = importOutcome(data.status)
      if (outcome === 'running' && data.project_id) {
        toast.success(getOutcomeTitle('running', t), {
          description: t('importResult.openingService'),
        })
        await openProject(data.project_id)
      } else if (outcome === 'not-started') {
        toast.success(getOutcomeTitle('not-started', t))
      } else {
        toast.error(getOutcomeTitle('failed', t))
      }
    },
    onError: (error: any) => {
      toast.error(t('importWizard.toast.executeFailed'), {
        description: error?.detail || t('importWizard.toast.tryAgain'),
      })
    },
  })

  // Handle source selection
  const handleSourceSelect = (source: ImportSource) => {
    setSelectedSource(source)
  }

  // Credential fields required for the selected source (empty = none needed)
  const credentialFields = selectedSource
    ? (SOURCE_CREDENTIALS[selectedSource]?.fields ?? [])
    : []

  const credentialsComplete = credentialFields.every((field) => {
    if (field === 'base_url') return credentialBaseUrl.trim() !== ''
    if (field === 'token') return credentialToken.trim() !== ''
    if (field === 'deploy_yml') return credentialDeployYml.trim() !== ''
    return credentialKubeconfig.trim() !== ''
  })

  // Build the per-request credentials payload for the selected source
  const buildCredentials = () => {
    if (credentialFields.length === 0) return undefined
    const extra: Record<string, string> = {}
    if (credentialFields.includes('kubeconfig')) {
      extra.kubeconfig = credentialKubeconfig
    }
    if (credentialFields.includes('deploy_yml')) {
      extra.deploy_yml = credentialDeployYml
    }
    if (
      SOURCE_CREDENTIALS[selectedSource ?? '']?.allowSkipTlsVerify &&
      credentialSkipTlsVerify
    ) {
      // Only ever sent when the user has explicitly opted in — the importer
      // verifies certs by default (see temps-import-portainer/src/client.rs).
      extra.verify_tls = 'false'
    }
    return {
      base_url: credentialFields.includes('base_url')
        ? credentialBaseUrl.trim()
        : null,
      token: credentialFields.includes('token') ? credentialToken.trim() : null,
      team_id: null,
      extra,
    }
  }

  // Handle discover workloads
  const handleDiscoverWorkloads = () => {
    if (!selectedSource) return

    discoverMutation.mutate({
      body: {
        source: selectedSource,
        credentials: buildCredentials(),
      },
    })
  }

  // Handle workload selection
  const handleWorkloadSelect = (workload: WorkloadDescriptor) => {
    setSelectedWorkload(workload)
  }

  // Handle repository selection (stable identity so RepositorySelector does
  // not re-fetch when the wizard re-renders on locale switches)
  const handleRepositorySelect = useCallback(
    (repository: RepositoryResponse, connectionId: number) => {
      setSelectedRepository(repository)
      setSelectedConnectionId(connectionId)
    },
    []
  )

  // Handle create plan
  const handleCreatePlan = () => {
    if (!selectedSource || !selectedWorkload) return

    createPlanMut.mutate({
      body: {
        source: selectedSource,
        workload_id: selectedWorkload.id,
        repository_id: selectedRepository?.id || null,
        credentials: buildCredentials(),
      },
    })
  }

  // Handle execute import
  const handleExecuteImport = () => {
    if (
      !importPlan ||
      !sessionId ||
      !selectedPreset ||
      !selectedBranch ||
      !projectName ||
      !canImportAsChosen(startApplication, importPlan?.plan.start_notice)
    )
      return

    // Extract just the preset name (before ::)
    const presetName = selectedPreset.includes('::')
      ? selectedPreset.split('::')[0]
      : selectedPreset

    executeImportMut.mutate({
      body: {
        session_id: sessionId,
        preset: presetName,
        directory: rootDirectory,
        main_branch: selectedBranch,
        project_name: projectName,
        dry_run: false,
        start: startApplication,
      },
    })
  }

  // Handle preset change and update root directory
  const handlePresetChange = (value: string) => {
    setSelectedPreset(value)

    // Update root directory based on preset
    if (value === 'custom') {
      // Keep current directory for custom
      return
    }

    const [, presetPath] = value.split('::')
    if (presetPath && presetPath !== 'root') {
      setRootDirectory(`./${presetPath}`)
    } else {
      setRootDirectory('./')
    }
  }

  // Navigation helpers
  const canGoNext = () => {
    switch (currentStep) {
      case 'select-source':
        return !!selectedSource && credentialsComplete
      case 'discover-workloads':
        return !!selectedWorkload
      case 'select-repository':
        // Optional: create_plan's own describe/describe_project call already
        // discovers the workload's git source (if any) independently of this
        // selection — linking a Temps-tracked repository here only adds
        // preset auto-detection and future git-push deploys. Image-only
        // workloads and public repos with no connected provider both proceed
        // without one.
        return true
      case 'configure-project':
        return (
          !!projectName &&
          !!selectedPreset &&
          !!selectedBranch &&
          !!rootDirectory
        ) // All configuration is mandatory
      case 'review-plan':
        return importPlan?.can_execute || false
      case 'execute':
        return false
      default:
        return false
    }
  }

  const handleNext = () => {
    switch (currentStep) {
      case 'select-source':
        handleDiscoverWorkloads()
        break
      case 'discover-workloads':
        setCurrentStep('select-repository')
        break
      case 'select-repository':
        setCurrentStep('configure-project')
        break
      case 'configure-project':
        handleCreatePlan()
        break
      case 'review-plan':
        handleExecuteImport()
        break
    }
  }

  const handleBack = () => {
    switch (currentStep) {
      case 'discover-workloads':
        setCurrentStep('select-source')
        break
      case 'select-repository':
        setCurrentStep('discover-workloads')
        break
      case 'configure-project':
        setCurrentStep('select-repository')
        break
      case 'review-plan':
        setCurrentStep('configure-project')
        break
    }
  }

  // Render step content
  const renderStepContent = () => {
    switch (currentStep) {
      case 'select-source':
        return (
          <div className="space-y-4">
            {sourcesLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            ) : (
              <RadioGroup
                aria-label={t('importWizard.source.radioGroupAria')}
                value={selectedSource || ''}
                onValueChange={(value) =>
                  handleSourceSelect(value as ImportSource)
                }
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {sources?.map((source: ImportSourceInfo) => (
                    <Card
                      key={source.source}
                      className={cn(
                        'cursor-pointer transition-all hover:bg-muted/50',
                        selectedSource === source.source &&
                          'ring-2 ring-primary'
                      )}
                      onClick={() => handleSourceSelect(source.source)}
                    >
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <SourceLogo
                              source={source.source}
                              className="h-8 w-8 shrink-0"
                            />
                            <div>
                              <CardTitle className="text-base">
                                {source.name}
                              </CardTitle>
                              <CardDescription className="text-xs">
                                v{source.version}
                              </CardDescription>
                            </div>
                          </div>
                          <RadioGroupItem
                            value={source.source}
                            aria-label={source.name}
                          />
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="flex flex-wrap gap-2">
                          {source.available ? (
                            <Badge variant="outline" className="text-xs">
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                              {t('importWizard.source.available')}
                            </Badge>
                          ) : (
                            <Badge variant="destructive" className="text-xs">
                              <AlertCircle className="h-3 w-3 mr-1" />
                              {t('importWizard.source.unavailable')}
                            </Badge>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </RadioGroup>
            )}

            {selectedSource && credentialFields.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    {t('importWizard.credentials.title', {
                      source:
                        sources?.find((s) => s.source === selectedSource)
                          ?.name ?? selectedSource,
                    })}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {t('importWizard.credentials.description')}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {credentialFields.includes('base_url') && (
                    <div className="space-y-2">
                      <Label htmlFor="import-base-url">
                        {t('importWizard.credentials.instanceUrlLabel')}
                      </Label>
                      <Input
                        id="import-base-url"
                        placeholder={
                          SOURCE_CREDENTIALS[selectedSource]
                            ?.baseUrlPlaceholder ?? 'https://…'
                        }
                        value={credentialBaseUrl}
                        onChange={(e) => setCredentialBaseUrl(e.target.value)}
                      />
                    </div>
                  )}
                  {credentialFields.includes('token') && (
                    <div className="space-y-2">
                      <Label htmlFor="import-token">
                        {t('importWizard.credentials.apiTokenLabel')}
                      </Label>
                      <Input
                        id="import-token"
                        type="password"
                        autoComplete="off"
                        placeholder={t(
                          'importWizard.credentials.apiTokenPlaceholder'
                        )}
                        value={credentialToken}
                        onChange={(e) => setCredentialToken(e.target.value)}
                      />
                    </div>
                  )}
                  {credentialFields.includes('kubeconfig') && (
                    <div className="space-y-2">
                      <Label htmlFor="import-kubeconfig">Kubeconfig</Label>
                      <Textarea
                        id="import-kubeconfig"
                        rows={8}
                        className="font-mono text-xs"
                        placeholder="apiVersion: v1&#10;kind: Config&#10;…"
                        value={credentialKubeconfig}
                        onChange={(e) =>
                          setCredentialKubeconfig(e.target.value)
                        }
                      />
                    </div>
                  )}
                  {credentialFields.includes('deploy_yml') && (
                    <div className="space-y-2">
                      <Label htmlFor="import-deploy-yml">
                        config/deploy.yml
                      </Label>
                      <Textarea
                        id="import-deploy-yml"
                        rows={10}
                        className="font-mono text-xs"
                        placeholder={
                          'service: my-app\nimage: my-user/my-app\nservers:\n  web:\n    - 192.168.0.1\n…'
                        }
                        value={credentialDeployYml}
                        onChange={(e) => setCredentialDeployYml(e.target.value)}
                      />
                    </div>
                  )}
                  {SOURCE_CREDENTIALS[selectedSource]?.allowSkipTlsVerify && (
                    <div className="flex items-start gap-2">
                      <Checkbox
                        id="import-skip-tls-verify"
                        checked={credentialSkipTlsVerify}
                        onCheckedChange={(checked) =>
                          setCredentialSkipTlsVerify(checked === true)
                        }
                      />
                      <Label
                        htmlFor="import-skip-tls-verify"
                        className="text-xs font-normal text-muted-foreground leading-tight"
                      >
                        {t('importWizard.credentials.skipTlsVerify')}
                      </Label>
                    </div>
                  )}
                  {SOURCE_CREDENTIALS[selectedSource]?.tokenHelpKey && (
                    <p className="text-xs text-muted-foreground">
                      {t(SOURCE_CREDENTIALS[selectedSource].tokenHelpKey)}
                    </p>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        )

      case 'discover-workloads': {
        const foundCountText = discoverMutation.data?.workloads
          ? tPlural(
              discoverMutation.data.workloads.length,
              'importWizard.discover.found.one',
              'importWizard.discover.found.other'
            )
          : ''
        return (
          <div className="space-y-4">
            {discoverMutation.isPending ? (
              <div className="flex flex-col items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
                <p className="text-sm text-muted-foreground">
                  {t('importWizard.discover.loading', {
                    source: selectedSource ?? '',
                  })}
                </p>
              </div>
            ) : discoverMutation.data?.workloads ? (
              <>
                {/* Search and Filter Controls */}
                <div className="space-y-3">
                  {/* Search Bar */}
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder={t('importWizard.discover.searchPlaceholder')}
                      value={workloadSearchTerm}
                      onChange={(e) => setWorkloadSearchTerm(e.target.value)}
                      className="pl-9 pr-9"
                      autoFocus
                    />
                    {workloadSearchTerm && (
                      <Button
                        aria-label={t('importWizard.discover.clearSearchAria')}
                        variant="ghost"
                        size="sm"
                        className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 p-0"
                        onClick={() => setWorkloadSearchTerm('')}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  {/* Toggle Extended Filters Button */}
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-muted-foreground">
                      {filteredWorkloads.length !==
                      discoverMutation.data.workloads.length
                        ? t('importWizard.discover.foundFiltered', {
                            found: foundCountText,
                            shown: filteredWorkloads.length,
                          })
                        : foundCountText}
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setShowExtendedFilters(!showExtendedFilters)
                      }
                    >
                      <Filter className="h-4 w-4 mr-2" />
                      {showExtendedFilters
                        ? t('importWizard.discover.hideFilters')
                        : t('importWizard.discover.showFilters')}
                    </Button>
                  </div>

                  {/* Extended Filters (Hidden by Default) */}
                  {showExtendedFilters && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">
                          {t('importWizard.discover.advancedFiltersTitle')}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <Label>
                              {t('importWizard.discover.statusLabel')}
                            </Label>
                            <Select
                              value={workloadStatusFilter}
                              onValueChange={setWorkloadStatusFilter}
                            >
                              <SelectTrigger className="mt-2">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="all">
                                  {t('importWizard.discover.allStatuses')}
                                </SelectItem>
                                {workloadFilters.statuses.map((status) => (
                                  <SelectItem key={status} value={status}>
                                    {status}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <div>
                            <Label>
                              {t('importWizard.discover.typeLabel')}
                            </Label>
                            <Select
                              value={workloadTypeFilter}
                              onValueChange={setWorkloadTypeFilter}
                            >
                              <SelectTrigger className="mt-2">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="all">
                                  {t('importWizard.discover.allTypes')}
                                </SelectItem>
                                {workloadFilters.types.map((type) => (
                                  <SelectItem key={type} value={type}>
                                    {type}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        {/* Clear Filters */}
                        {(workloadStatusFilter !== 'all' ||
                          workloadTypeFilter !== 'all') && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setWorkloadStatusFilter('all')
                              setWorkloadTypeFilter('all')
                            }}
                            className="w-full"
                          >
                            <X className="h-4 w-4 mr-2" />
                            {t('importWizard.discover.clearFilters')}
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  )}
                </div>

                {/* Workload List */}
                {filteredWorkloads.length === 0 ? (
                  <Card className="border-dashed">
                    <CardContent className="flex flex-col items-center justify-center py-12">
                      <Container className="h-12 w-12 text-muted-foreground mb-4" />
                      <p className="text-sm font-medium">
                        {t('importWizard.discover.emptyTitle')}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {t('importWizard.discover.emptyHint')}
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  <RadioGroup
                    aria-label={t('importWizard.discover.radioGroupAria')}
                    value={selectedWorkload?.id || ''}
                    onValueChange={(value) => {
                      const workload = filteredWorkloads.find(
                        (w) => w.id === value
                      )
                      if (workload) handleWorkloadSelect(workload)
                    }}
                  >
                    <div className="space-y-3">
                      {filteredWorkloads.map((workload) => (
                        <Card
                          key={workload.id}
                          className={cn(
                            'cursor-pointer transition-all hover:bg-muted/50',
                            selectedWorkload?.id === workload.id &&
                              'ring-2 ring-primary'
                          )}
                          onClick={() => handleWorkloadSelect(workload)}
                        >
                          <CardHeader className="pb-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <Container className="h-6 w-6 text-primary" />
                                <div>
                                  <CardTitle className="text-sm">
                                    {workload.name || workload.id}
                                  </CardTitle>
                                  <CardDescription className="text-xs">
                                    {workload.image || workload.workload_type}
                                  </CardDescription>
                                </div>
                              </div>
                              <RadioGroupItem
                                value={workload.id}
                                aria-label={workload.name || workload.id}
                              />
                            </div>
                          </CardHeader>
                          <CardContent className="pt-0">
                            <div className="flex flex-wrap gap-2">
                              <Badge variant="secondary" className="text-xs">
                                {workload.status}
                              </Badge>
                              <Badge variant="outline" className="text-xs">
                                {workload.workload_type}
                              </Badge>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </RadioGroup>
                )}
              </>
            ) : null}
          </div>
        )
      }

      case 'select-repository':
        return (
          <div className="space-y-4">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {t('importWizard.repository.hint')}
              </AlertDescription>
            </Alert>

            <RepositorySelector
              value={selectedRepository}
              onChange={handleRepositorySelect}
              showSearch={true}
            />
          </div>
        )

      case 'configure-project':
        return (
          <div className="space-y-4">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {t('importWizard.configure.hint')}
              </AlertDescription>
            </Alert>

            {/* Single Card for All Configuration */}
            <Card>
              <CardContent className="pt-6 space-y-6">
                {/* Project Name */}
                <div className="space-y-2">
                  <Label
                    htmlFor="import-service-name"
                    className="text-base font-semibold"
                  >
                    {t('importWizard.configure.serviceNameLabel')}
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    {t('importWizard.configure.serviceNameDesc')}
                  </p>
                  <Input
                    id="import-service-name"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="my-awesome-project"
                    autoFocus
                  />
                </div>

                {/* Branch Selection */}
                <div className="space-y-2">
                  <Label
                    htmlFor={
                      selectedRepository && selectedConnectionId
                        ? undefined
                        : 'import-branch'
                    }
                    className="text-base font-semibold"
                  >
                    {t('importWizard.configure.branchLabel')}
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    {t('importWizard.configure.branchDesc')}
                  </p>
                  {selectedRepository && selectedConnectionId ? (
                    <BranchSelector
                      repoOwner={selectedRepository.owner || ''}
                      repoName={selectedRepository.name || ''}
                      connectionId={selectedConnectionId}
                      defaultBranch={
                        selectedRepository.default_branch || 'main'
                      }
                      value={selectedBranch}
                      onChange={setSelectedBranch}
                    />
                  ) : (
                    <Input
                      id="import-branch"
                      value={selectedBranch}
                      onChange={(e) => setSelectedBranch(e.target.value)}
                      placeholder="main"
                    />
                  )}
                </div>

                {/* Framework Preset */}
                <div className="space-y-2">
                  <Label className="text-base font-semibold">
                    {t('importWizard.configure.presetLabel')}
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    {t('importWizard.configure.presetDesc')}
                  </p>
                  {!selectedBranch ? (
                    <Alert>
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>
                        {t('importWizard.configure.selectBranchFirst')}
                      </AlertDescription>
                    </Alert>
                  ) : (
                    <div className="space-y-4">
                      <FrameworkSelector
                        presetData={presetData}
                        isLoading={presetLoading}
                        error={presetError}
                        selectedPreset={selectedPreset}
                        onSelectPreset={handlePresetChange}
                      />

                      <div>
                        <Label htmlFor="import-root-directory">
                          {t('importWizard.configure.rootDirLabel')}
                        </Label>
                        <Input
                          id="import-root-directory"
                          value={rootDirectory}
                          onChange={(e) => setRootDirectory(e.target.value)}
                          placeholder="./"
                          className="mt-2"
                          readOnly={selectedPreset !== 'custom'}
                        />
                        <p className="text-xs text-muted-foreground mt-1">
                          {selectedPreset !== 'custom'
                            ? t('importWizard.configure.rootDirFromPreset')
                            : t('importWizard.configure.rootDirCustomHint')}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )

      case 'review-plan':
        return (
          <div className="space-y-4">
            {createPlanMut.isPending ? (
              <div className="flex flex-col items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
                <p className="text-sm text-muted-foreground">
                  {t('importWizard.review.loading')}
                </p>
              </div>
            ) : importPlan ? (
              <>
                {!importPlan.can_execute && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      {t('importWizard.review.issuesWarning')}
                    </AlertDescription>
                  </Alert>
                )}

                <StartChoice
                  notice={importPlan.plan.start_notice}
                  start={startApplication}
                  onStartChange={setStartApplication}
                  disabled={executeImportMut.isPending}
                />

                <Card>
                  <CardHeader>
                    <CardTitle>
                      {t('importWizard.review.configTitle')}
                    </CardTitle>
                    <CardDescription>
                      {importPlan.plan.summary.headline}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="text-muted-foreground">
                        {t('importWizard.review.serviceName')}
                      </div>
                      <div className="font-medium">{projectName}</div>

                      <div className="text-muted-foreground">
                        {t('importWizard.review.generatedName')}
                      </div>
                      <div className="font-medium">
                        {importPlan.plan.project.name}
                      </div>

                      <div className="text-muted-foreground">
                        {t('importWizard.review.type')}
                      </div>
                      <div className="font-medium">
                        {importPlan.plan.project.project_type}
                      </div>

                      <div className="text-muted-foreground">
                        {t('importWizard.review.selectedPreset')}
                      </div>
                      <div className="font-medium">
                        {selectedPreset?.split('::')[0] || 'custom'}
                      </div>

                      <div className="text-muted-foreground">
                        {t('importWizard.review.rootDirectory')}
                      </div>
                      <div className="font-medium">
                        <code className="px-2 py-1 bg-muted rounded text-xs">
                          {rootDirectory}
                        </code>
                      </div>

                      <div className="text-muted-foreground">
                        {t('importWizard.review.branch')}
                      </div>
                      <div className="font-medium">
                        <code className="px-2 py-1 bg-muted rounded text-xs">
                          {selectedBranch}
                        </code>
                      </div>

                      <div className="text-muted-foreground">
                        {t('importWizard.review.source')}
                      </div>
                      <div className="font-medium">
                        {importPlan.plan.source}
                      </div>

                      {selectedRepository && (
                        <>
                          <div className="text-muted-foreground">
                            {t('importWizard.review.repository')}
                          </div>
                          <div className="font-medium">
                            {selectedRepository.full_name}
                          </div>
                        </>
                      )}
                    </div>
                  </CardContent>
                </Card>

                <LeftOut plan={importPlan.plan} />

                {importPlan.plan.deployment.env_vars &&
                  Object.keys(importPlan.plan.deployment.env_vars).length >
                    0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle>
                          {t('importWizard.review.envVarsTitle')}
                        </CardTitle>
                        <CardDescription>
                          {tPlural(
                            Object.keys(importPlan.plan.deployment.env_vars)
                              .length,
                            'importWizard.review.envVarsCount.one',
                            'importWizard.review.envVarsCount.other'
                          )}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-1">
                          {Object.entries(
                            importPlan.plan.deployment.env_vars
                          ).map(([envKey, envValue]) => {
                            // Extract the actual key and value from the object structure
                            let key = envKey
                            let value: string

                            if (
                              typeof envValue === 'object' &&
                              envValue !== null
                            ) {
                              // If it's an object with 'key' and 'value' properties
                              const envObj = envValue as any
                              key = envObj.key || envKey
                              value = envObj.value || String(envValue)
                            } else {
                              value = String(envValue)
                            }

                            const shouldMask = shouldMaskValue(key)

                            return (
                              <div
                                key={key}
                                className="grid grid-cols-[200px_1fr] gap-2 items-start py-2 border-b last:border-0"
                              >
                                <code className="px-2 py-1 bg-muted rounded text-xs font-medium truncate">
                                  {key}
                                </code>
                                {shouldMask ? (
                                  <MaskedValue value={value} />
                                ) : (
                                  <code className="px-2 py-1 bg-muted rounded text-xs break-all">
                                    {value}
                                  </code>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  )}
              </>
            ) : null}
          </div>
        )

      case 'execute':
        return (
          <ImportResult
            result={executeImportMut.data}
            onOpenProject={openProject}
          />
        )

      default:
        return null
    }
  }

  const currentStepConfig = STEP_CONFIG[currentStep]
  const StepIcon = currentStepConfig.icon

  const handleEnterSubmit = useEnterSubmit(() => {
    handleNext()
  })

  return (
    <div className={cn('space-y-6', className)} onKeyDown={handleEnterSubmit}>
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="flex items-center justify-center h-12 w-12 rounded-lg bg-primary/10">
          <StepIcon className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h2 className="text-2xl font-bold">
            {t(currentStepConfig.titleKey)}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t(currentStepConfig.descriptionKey)}
          </p>
        </div>
      </div>

      {/* Progress indicator */}
      <div className="flex items-center gap-2">
        {Object.keys(STEP_CONFIG).map((step, index) => {
          const stepIndex = Object.keys(STEP_CONFIG).indexOf(currentStep)
          const isActive = step === currentStep
          const isCompleted = index < stepIndex

          return (
            <div key={step} className="flex items-center flex-1">
              <div
                className={cn(
                  'h-2 rounded-full flex-1 transition-colors',
                  isCompleted && 'bg-primary',
                  isActive && 'bg-primary/50',
                  !isActive && !isCompleted && 'bg-muted'
                )}
              />
            </div>
          )
        })}
      </div>

      {/* Step content */}
      <Card>
        <CardContent className="pt-6">{renderStepContent()}</CardContent>
      </Card>

      {/* Navigation buttons */}
      <div className="flex justify-between gap-3">
        <div>
          {currentStep !== 'select-source' && currentStep !== 'execute' && (
            <Button
              variant="outline"
              onClick={handleBack}
              disabled={executeImportMut.isPending}
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              {t('importWizard.nav.back')}
            </Button>
          )}
        </div>

        <div className="flex gap-3">
          {onCancel && currentStep !== 'execute' && (
            <Button variant="outline" onClick={onCancel}>
              {t('importWizard.nav.cancel')}
            </Button>
          )}

          {currentStep !== 'execute' && (
            <Button
              onClick={handleNext}
              disabled={
                !canGoNext() ||
                (currentStep === 'review-plan' &&
                  !canImportAsChosen(
                    startApplication,
                    importPlan?.plan.start_notice
                  )) ||
                discoverMutation.isPending ||
                createPlanMut.isPending ||
                executeImportMut.isPending
              }
            >
              {currentStep === 'select-source' &&
                t('importWizard.nav.discoverWorkloads')}
              {currentStep === 'discover-workloads' &&
                t('importWizard.nav.continue')}
              {currentStep === 'select-repository' &&
                t('importWizard.nav.configureService')}
              {currentStep === 'configure-project' &&
                t('importWizard.nav.createPlan')}
              {currentStep === 'review-plan' &&
                (executeImportMut.isPending
                  ? t('importWizard.nav.importing')
                  : startApplication
                    ? t('importWizard.nav.importAndStart')
                    : t('importWizard.nav.importOnly'))}
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
