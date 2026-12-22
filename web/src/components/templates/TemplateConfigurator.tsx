// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { DeliveryProjectOption } from '@/components/domains/DeliveryProjectOption'
import { DeployTargetSelector } from '@/components/project/DeployTargetSelector'
import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { Link, useNavigate } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm, useWatch, type FieldPath } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod/v4'
import { toast } from 'sonner'
import {
  createProjectFromTemplateMutation,
  listConnectionsOptions,
  listGitProvidersOptions,
} from '@/api/client/@tanstack/react-query.gen'
import { invalidateProjectLists } from '@/lib/project-list-cache'
import type {
  CreatableServiceTypeRoute,
  CreateProjectFromTemplateRequest,
  TemplateResponse,
  ConnectionResponse,
  ExternalServiceInfo,
} from '@/api/client/types.gen'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from '@/components/ui/form'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ServiceLogo } from '@/components/ui/service-logo'
import { CreateServiceDialog } from '@/components/storage/CreateServiceDialog'
import {
  ProvidedEnvironmentVariables,
  ProvidedEnvironmentVariableWarning,
} from '@/components/project/ProvidedEnvironmentVariables'
import {
  isNonOverridableProvidedEnvironmentVariable,
  type ProvidedEnvironmentVariableCollision,
} from '@/lib/provided-environment-variables'
import { TemplateImage } from '@/components/templates/TemplateImage'
import {
  runGenerator,
  generatorDependsOnRepoName,
  resolveDeploymentUrlBase,
} from '@/components/templates/envVarGenerators'
import { useI18n, type TranslateFn } from '@/i18n'
import {
  localizeTemplateDescription,
  localizeTemplateEnvDescription,
  localizeTemplateTag,
} from '@/lib/template-catalog-i18n'
import { useSettings } from '@/hooks/useSettings'
import { getErrorMessage } from '@/utils/errorHandling'
import { cn } from '@/lib/utils'
import { getAddServiceTypes } from '@/lib/addServiceTypes'
import {
  createProjectEnvironmentVariablesSchema,
  templateEnvironmentVariableDefaultsToSecret,
} from '@/lib/project-environment-variables'
import {
  templateRuntimeDefaults,
  createTemplateRuntimeDefaultsSchema,
  templateRuntimeOverrides,
  type TemplateRuntimeDefaults,
} from '@/lib/template-runtime-defaults'
import {
  getTemplateServiceRequirements,
  normalizeTemplateServiceType,
  selectCreatedDatabase,
  toggleDatabaseSelection,
} from '@/lib/template-service-requirements'
import { useAllServices } from '@/hooks/useAllServices'
import { useNodeCapability } from '@/hooks/useNodeCapability'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { useJoinGroupAfterCreate } from '@/components/project-groups/useJoinGroupAfterCreate'
import {
  canAddWorkerNode,
  canManageSshServers,
  SSH_SERVERS_URL,
  sshServersCount,
  WORKER_NODES_URL,
} from '@/lib/worker-nodes'
import { isPresetUnsupportedForSsh } from '@/lib/ssh-deploy-support'
import { MultiServiceTemplateConfigurator } from './MultiServiceTemplateConfigurator'
import { isMultiServiceTemplate } from './multi-service-template'
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronDown,
  Database,
  Eye,
  EyeOff,
  ExternalLink,
  GitBranch,
  Loader2,
  Lock,
  Plus,
  Rocket,
  RotateCcw,
  Settings,
  Sparkles,
  Star,
  User,
  X,
} from 'lucide-react'
import Github from '@/icons/Github'
import Gitlab from '@/icons/Gitlab'

const EMPTY_SERVICE_IDS: number[] = []

/**
 * Renders the correct icon for a Git provider type — used in the connection
 * picker so a GitLab connection doesn't show the GitHub mark.
 */
function ProviderIcon({
  providerType,
  className = 'h-4 w-4',
}: {
  providerType: string | undefined
  className?: string
}) {
  if (providerType === 'github' || providerType === 'github_app') {
    return <Github className={className} />
  }
  if (providerType === 'gitlab') {
    return <Gitlab className={className} />
  }
  return <GitBranch className={className} />
}

// Form schema factory (rebuilt on locale change so Zod errors translate live)
function createFormSchema(t: TranslateFn) {
  return z.object({
    projectName: z
      .string()
      .min(1, t('templateConfig.validation.serviceNameRequired')),
    repositoryName: z
      .string()
      .min(1, t('templateConfig.validation.repositoryNameRequired')),
    repositoryOwner: z.string().optional(),
    // Optional: when omitted the project deploys directly from the template's
    // public source repository (one-click, no Git account required) instead of
    // forking it into the user's Git provider.
    gitProviderConnectionId: z.number().optional(),
    private: z.boolean(),
    automaticDeploy: z.boolean(),
    storageServices: z.array(z.number()),
    environmentVariables: createProjectEnvironmentVariablesSchema(t),
    // Source-based templates do not render runtime controls, so they must not be
    // blocked by image-only validation. Image templates always seed this value
    // from their curated defaults and validate it before submission.
    runtime: createTemplateRuntimeDefaultsSchema(t).optional(),
  })
}

type FormValues = z.infer<ReturnType<typeof createFormSchema>>

function isFieldErrorNode(value: unknown): value is { type: string } {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    'type' in (value as Record<string, unknown>) &&
    typeof (value as { type?: unknown }).type === 'string'
  )
}

function collectClientErrorPaths(
  node: unknown,
  prefix = ''
): FieldPath<FormValues>[] {
  if (!node || typeof node !== 'object') return []
  const paths: FieldPath<FormValues>[] = []
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue
    if (key === 'ref') continue
    const path = key === 'root' ? prefix : prefix ? `${prefix}.${key}` : key
    if (isFieldErrorNode(value)) {
      if (value.type !== 'server' && value.type !== 'manual' && path) {
        paths.push(path as FieldPath<FormValues>)
      }
      continue
    }
    paths.push(...collectClientErrorPaths(value, path))
  }
  return Array.from(new Set(paths))
}

// Repository URL Preview Component
interface RepositoryPreviewProps {
  repositoryName: string
  repositoryOwner?: string
  connection?: ConnectionResponse
}

function RepositoryPreview({
  repositoryName,
  repositoryOwner,
  connection,
}: RepositoryPreviewProps) {
  const { t } = useI18n()

  if (!repositoryName || !connection) return null

  const owner = repositoryOwner || connection.account_name
  const repoUrl = `github.com/${owner}/${repositoryName}`

  return (
    <div className="rounded-lg border bg-muted/50 p-4">
      <div className="flex items-center gap-2 text-sm">
        <GitBranch className="h-4 w-4 text-muted-foreground" />
        <span className="text-muted-foreground">
          {t('templateConfig.repoPreview.label')}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <code className="flex-1 rounded bg-background px-3 py-2 font-mono text-sm">
          {repoUrl}
        </code>
        <a
          href={`https://${repoUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-9 w-9"
          title={t('templateConfig.repoPreview.linkTitle')}
          aria-label={t('templateConfig.repoPreview.linkTitle')}
        >
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>
    </div>
  )
}

interface TemplateConfiguratorProps {
  template: TemplateResponse
  onCancel?: () => void
  onSuccess?: () => void
  className?: string
}

function formatTemplateMemory(
  mebibytes: number,
  formatNumber: (value: number) => string
): string {
  if (mebibytes >= 1024 && mebibytes % 1024 === 0) {
    return `${formatNumber(mebibytes / 1024)} GB`
  }
  if (mebibytes >= 1024) {
    return `${formatNumber(Number((mebibytes / 1024).toFixed(1)))} GB`
  }
  return `${formatNumber(mebibytes)} MB`
}

function runtimeProfileSummary(
  runtime: TemplateRuntimeDefaults,
  t: TranslateFn,
  formatNumber: (value: number) => string
): string {
  const values = [
    runtime.cpuRequest
      ? t('templateConfig.runtimeSummary.cpuRequested', {
          value: runtime.cpuRequest,
        })
      : t('templateConfig.runtimeSummary.cpuRequestInherited'),
    runtime.cpuLimit
      ? runtime.cpuLimit === '0'
        ? t('templateConfig.runtimeSummary.cpuUncapped')
        : t('templateConfig.runtimeSummary.cpuLimit', {
            value: runtime.cpuLimit,
          })
      : t('templateConfig.runtimeSummary.cpuLimitInherited'),
    runtime.memoryRequest
      ? t('templateConfig.runtimeSummary.memoryRequested', {
          value: formatTemplateMemory(
            Number(runtime.memoryRequest),
            formatNumber
          ),
        })
      : t('templateConfig.runtimeSummary.memoryRequestInherited'),
    runtime.memoryLimit
      ? runtime.memoryLimit === '0'
        ? t('templateConfig.runtimeSummary.memoryUncapped')
        : t('templateConfig.runtimeSummary.memoryLimit', {
            value: formatTemplateMemory(
              Number(runtime.memoryLimit),
              formatNumber
            ),
          })
      : t('templateConfig.runtimeSummary.memoryLimitInherited'),
  ]

  return values.join(' · ')
}

/**
 * Configures a template before creating it. A template with several
 * services is created by the server as one operation (instantiate) and gets
 * its own form; a single-service template keeps the one-request flow.
 */
export function TemplateConfigurator(props: TemplateConfiguratorProps) {
  if (isMultiServiceTemplate(props.template)) {
    return <MultiServiceTemplateConfigurator {...props} />
  }
  return <SingleServiceTemplateConfigurator {...props} />
}

function SingleServiceTemplateConfigurator({
  template,
  onCancel,
  onSuccess,
  className,
}: TemplateConfiguratorProps) {
  const { t, locale, formatDate, formatNumber } = useI18n()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  // `?group=<id>`: the created service joins that project and the user
  // lands there; a failed join is reported with Retry (never silent).
  const {
    group: targetGroup,
    finish,
    joinGroupDialog,
  } = useJoinGroupAfterCreate()
  const [deliveryProvider, setDeliveryProvider] = useState<
    'none' | 'cloudflare' | 'bunny' | undefined
  >(undefined)
  const [targetSshServerId, setTargetSshServerId] = useState<number | null>(
    null
  )
  const { data: nodeCapability } = useNodeCapability()
  const sshCount = sshServersCount(nodeCapability)
  const canManageNodes = canAddWorkerNode(nodeCapability)
  const canManageSsh = canManageSshServers(nodeCapability)
  const sshUnsupportedReason = isPresetUnsupportedForSsh(template.preset)
    ? t('deployTarget.sshUnsupportedPreset')
    : null
  if (sshUnsupportedReason && targetSshServerId !== null) {
    setTargetSshServerId(null)
  }
  const effectiveTargetSshServerId = sshUnsupportedReason
    ? null
    : targetSshServerId
  // Image-based templates pull and run a prebuilt image directly (no build, no Git).
  // Source-build templates always require a local engine or build worker node.
  const isImageTemplate = Boolean(template.image?.trim())
  const needsWorkerForSourceBuild =
    nodeCapability?.schedulable === false && !isImageTemplate
  const noTargetSelected =
    nodeCapability?.schedulable === false &&
    isImageTemplate &&
    effectiveTargetSshServerId == null
  const deploymentBlocked = needsWorkerForSourceBuild || noTargetSelected

  // State
  const [showSecrets, setShowSecrets] = useState<Record<number, boolean>>({})
  const [runtimeOpen, setRuntimeOpen] = useState(false)
  const [isCreateServiceDialogOpen, setIsCreateServiceDialogOpen] =
    useState(false)
  const [selectedServiceType, setSelectedServiceType] =
    useState<CreatableServiceTypeRoute | null>(null)
  const [newlyCreatedServices, setNewlyCreatedServices] = useState<
    ExternalServiceInfo[]
  >([])
  const [providedEnvironmentVariables, setProvidedEnvironmentVariables] =
    useState<ProvidedEnvironmentVariableCollision[] | null>(null)

  // Fetch connections
  const { data: connectionsData, isLoading: isLoadingConnections } = useQuery({
    ...listConnectionsOptions(),
  })

  // Fetch git providers so we can render the right icon per connection
  // (a GitLab connection should not show the GitHub mark).
  const { data: gitProviders } = useQuery({
    ...listGitProvidersOptions(),
  })

  const providerTypeForConnection = (
    conn: ConnectionResponse
  ): string | undefined =>
    gitProviders?.find((p) => p.id === conn.provider_id)?.provider_type

  // Fetch existing services
  const {
    data: existingServices,
    isPending: isLoadingServices,
    isError: isServicesError,
    refetch: refetchServices,
  } = useAllServices()
  const availableServices = useMemo(() => {
    const servicesById = new Map<number, ExternalServiceInfo>()
    existingServices?.forEach((service) =>
      servicesById.set(service.id, service)
    )
    newlyCreatedServices.forEach((service) =>
      servicesById.set(service.id, service)
    )
    return Array.from(servicesById.values())
  }, [existingServices, newlyCreatedServices])

  // Platform settings provide `preview_domain` (used for deployment URLs) and
  // `external_url`. These drive the `app_url` env-var generator so generated
  // URLs match the proxy's actual routing rules instead of guessing `temps.sh`.
  const { data: platformSettings } = useSettings()

  // Generate default repo name from project name
  const generateRepoName = (projectName: string) => {
    return projectName
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
  }

  const initialRepoName = generateRepoName(template.name)
  const deploymentUrlBase = useMemo(
    () =>
      resolveDeploymentUrlBase({
        previewDomain: platformSettings?.preview_domain,
        externalUrl: platformSettings?.external_url,
        proxyPort: platformSettings?.proxy_port,
      }),
    [
      platformSettings?.preview_domain,
      platformSettings?.external_url,
      platformSettings?.proxy_port,
    ]
  )

  const configurableTemplateEnvVars = useMemo(
    () => template.env_vars,
    [template.env_vars]
  )

  // Initialize form with template defaults, running any default_generator on
  // mount so required fields like NEXTAUTH_URL / NEXTAUTH_SECRET start filled.
  const schema = useMemo(() => createFormSchema(t), [t])
  const resolver = useMemo(() => zodResolver(schema), [schema])
  const addServiceTypes = useMemo(() => getAddServiceTypes(t), [t])
  const form = useForm<FormValues>({
    resolver,
    mode: 'onSubmit',
    defaultValues: {
      projectName: template.name,
      repositoryName: initialRepoName,
      repositoryOwner: undefined,
      gitProviderConnectionId: undefined as unknown as number,
      private: true,
      automaticDeploy: true,
      storageServices: [],
      runtime: template.image ? templateRuntimeDefaults(template) : undefined,
      environmentVariables: configurableTemplateEnvVars.map((env) => {
        const generated =
          runGenerator(env.default_generator, {
            repositoryName: initialRepoName,
            base: deploymentUrlBase,
          }) || ''
        return {
          key: env.name,
          value: env.default || generated,
          isSecret: templateEnvironmentVariableDefaultsToSecret({
            templateKind: template.kind,
            key: env.name,
            defaultGenerator: env.default_generator,
            explicitSecret: env.secret,
          }),
        }
      }),
    },
  })

  // Keep a ref synced to current form errors via effect (never during render)
  // so locale switches re-validate only client-side Zod error leaf paths while
  // preserving server/manual errors and all user drafts.
  const { errors } = form.formState
  const errorsRef = useRef(errors)
  useEffect(() => {
    errorsRef.current = errors
  }, [errors])

  const prevLocaleRef = useRef(locale)
  useEffect(() => {
    if (prevLocaleRef.current === locale) return
    prevLocaleRef.current = locale
    const clientPaths = collectClientErrorPaths(errorsRef.current)
    if (clientPaths.length > 0) {
      void form.trigger(clientPaths)
    }
  }, [locale, form])

  useEffect(() => {
    if (providedEnvironmentVariables === null) return
    const templateKeys = new Set(
      template.env_vars.map((variable) => variable.name)
    )
    const currentVariables = form.getValues('environmentVariables') || []
    const configurableVariables = currentVariables.filter(
      (variable) =>
        !templateKeys.has(variable.key) ||
        !isNonOverridableProvidedEnvironmentVariable(
          variable.key,
          providedEnvironmentVariables
        )
    )
    if (configurableVariables.length !== currentVariables.length) {
      form.setValue('environmentVariables', configurableVariables, {
        shouldValidate: false,
      })
    }
  }, [form, providedEnvironmentVariables, template.env_vars])

  // Track which generator-produced values are still "untouched" by the user so
  // we can re-run repo-name-dependent generators (`app_url`) when the slug changes.
  // Keyed by env-var name, value is the last value we generated.
  const autoGeneratedRef = useRef<Record<string, string>>(
    (() => {
      const seeded: Record<string, string> = {}
      for (const env of configurableTemplateEnvVars) {
        const value =
          runGenerator(env.default_generator, {
            repositoryName: initialRepoName,
            base: deploymentUrlBase,
          }) || ''
        if (value && !env.default) seeded[env.name] = value
      }
      return seeded
    })()
  )

  // Auto-select first connection when available. Skipped for image-based
  // templates, which deploy a prebuilt image and never touch Git.
  useEffect(() => {
    if (template.image) return
    if (
      connectionsData?.connections?.length &&
      !form.getValues('gitProviderConnectionId')
    ) {
      form.setValue(
        'gitProviderConnectionId',
        connectionsData.connections[0].id,
        {
          shouldValidate: true,
        }
      )
    }
  }, [connectionsData, form, template.image])

  // Auto-select an existing service that satisfies a template requirement, so a
  // returning user who already has (say) a Postgres service gets it attached
  // with zero extra clicks — true "almost one-click" deploy. We only pre-select
  // when nothing is selected yet, and never override the user's choices. New
  // users with no matching service create one via the "Add Service" button.
  const autoSelectedServicesRef = useRef(false)
  useEffect(() => {
    if (autoSelectedServicesRef.current) return
    if (availableServices.length === 0) return
    if (template.services.length === 0) return
    if ((form.getValues('storageServices') || []).length > 0) return

    const wanted = new Set(
      template.services.map((serviceType) =>
        normalizeTemplateServiceType(serviceType)
      )
    )
    const matchIds: number[] = []
    for (const required of wanted) {
      // First existing service whose type matches the required engine.
      const match = availableServices.find(
        (svc: ExternalServiceInfo) =>
          normalizeTemplateServiceType(svc.service_type) === required &&
          !matchIds.includes(svc.id)
      )
      if (match) matchIds.push(match.id)
    }

    if (matchIds.length > 0) {
      autoSelectedServicesRef.current = true
      form.setValue('storageServices', matchIds, { shouldValidate: false })
    }
  }, [availableServices, template.services, form])

  // Watch project name to update repo name
  const projectName = useWatch({ control: form.control, name: 'projectName' })
  useEffect(() => {
    if (projectName) {
      form.setValue('repositoryName', generateRepoName(projectName), {
        shouldValidate: false,
      })
    }
  }, [projectName, form])

  // When the repo name OR resolved deployment URL base changes, re-run
  // generators that depend on those inputs (e.g. `app_url` -> NEXTAUTH_URL).
  // We only overwrite the form value if the user hasn't manually edited it —
  // detected by comparing against the last value we wrote ourselves.
  //
  // `deploymentUrlBase` is included so values get re-computed once
  // `useSettings` returns the platform's actual `preview_domain` /
  // `external_url` (the first render uses the browser-host fallback, which
  // is wrong on local dev). Tracking it as a serialized string avoids
  // re-running on every memo identity change.
  const baseKey = `${deploymentUrlBase.scheme}://${deploymentUrlBase.host}${
    deploymentUrlBase.port ? `:${deploymentUrlBase.port}` : ''
  }`
  const repositoryNameWatch = useWatch({
    control: form.control,
    name: 'repositoryName',
  })
  const repositoryOwnerWatch = useWatch({
    control: form.control,
    name: 'repositoryOwner',
  })
  useEffect(() => {
    if (!repositoryNameWatch) return
    const currentVars = form.getValues('environmentVariables') || []
    const autoGenerated = autoGeneratedRef.current
    const nextAutoGenerated = { ...autoGenerated }
    let mutated = false

    configurableTemplateEnvVars.forEach((envTemplate) => {
      if (!generatorDependsOnRepoName(envTemplate.default_generator)) return

      const idx = currentVars.findIndex((v) => v.key === envTemplate.name)
      if (idx === -1) return

      const currentValue = currentVars[idx].value
      const lastAuto = autoGenerated[envTemplate.name]
      const isUntouched = currentValue === '' || currentValue === lastAuto
      if (!isUntouched) return

      const newValue =
        runGenerator(envTemplate.default_generator, {
          repositoryName: repositoryNameWatch,
          base: deploymentUrlBase,
        }) || ''
      if (newValue && newValue !== currentValue) {
        form.setValue(`environmentVariables.${idx}.value`, newValue, {
          shouldValidate: false,
        })
        nextAutoGenerated[envTemplate.name] = newValue
        mutated = true
      }
    })

    if (mutated) autoGeneratedRef.current = nextAutoGenerated
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repositoryNameWatch, baseKey])

  // ADR 045: a template deploy is another way to name a slug this host
  // grants the Docker socket to, so the create can come back 428.
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()

  // Create project mutation
  const createFromTemplateMutation = useMutation({
    ...createProjectFromTemplateMutation(),
    onSuccess: async (data) => {
      if (data.deployment_queued === false) {
        toast.warning(
          data.deployment_error ??
            t('templateConfig.toast.createdRetryDeploy', {
              name: data.project_name,
            })
        )
      } else {
        toast.success(
          t('templateConfig.toast.createdSuccess', { name: data.project_name })
        )
      }
      onSuccess?.()
      // The server queues a Git service's first deployment as part of
      // creating it and the create request has no project field, so join
      // before anything else (cache refreshes included) to keep the window in
      // which that deployment is planned without the project's shared
      // variables as short as possible.
      await finish(
        {
          id: data.project_id,
          slug: data.project_slug,
          name: data.project_name,
        },
        `/projects/${data.project_slug}?new=true`
      )
      await invalidateProjectLists(queryClient)
    },
    onError: (error, variables) => {
      // ADR 045: a slug this host grants the Docker socket to is admin-only
      // and step-up verified, so this can be a 428 asking the admin to
      // re-verify rather than a failure. Checked first — the toast below
      // would otherwise report a create that is about to succeed as failed.
      if (
        handleSensitiveActionError(error, () =>
          createFromTemplateMutation.mutate(variables)
        )
      ) {
        return
      }
      // The backend returns RFC 7807 Problem Details, which surface their
      // message via `detail` / `title` rather than `error.message` (which is
      // `undefined` and previously rendered as "Failed to create project: undefined").
      const message = getErrorMessage(
        error,
        t('templateConfig.toast.unknownError')
      )
      toast.error(t('templateConfig.toast.createFailed', { message }))
      console.error('Template service creation failed:', error)
    },
  })

  // Service toggle handler
  const handleServiceToggle = useCallback(
    (serviceId: number) => {
      const currentServices = form.getValues('storageServices') || []
      const result = toggleDatabaseSelection(
        currentServices,
        serviceId,
        availableServices
      )
      if (result.conflictingService) {
        toast.error(t('templateConfig.toast.databaseConflictTitle'), {
          description: t('templateConfig.toast.databaseConflictDescription', {
            name: result.conflictingService.name,
          }),
        })
        return
      }
      form.setValue('storageServices', result.selectedServiceIds)
    },
    [form, availableServices, t]
  )

  // A database created from this form is linked, replacing the selected one
  // of the same type (both would publish the same variables).
  const linkCreatedDatabase = useCallback(
    (service: ExternalServiceInfo) => {
      const result = selectCreatedDatabase(
        form.getValues('storageServices') || [],
        service,
        [...availableServices, service]
      )
      form.setValue('storageServices', result.selectedServiceIds)
      if (result.replaced.length > 0) {
        toast.info(
          t('templateConfig.toast.databaseReplaced', {
            name: service.name,
            replaced: result.replaced.map((s) => s.name).join(', '),
          })
        )
      }
    },
    [form, availableServices, t]
  )

  // Form submission
  const handleSubmit = (data: FormValues) => {
    if (sshUnsupportedReason && targetSshServerId !== null) {
      toast.error(sshUnsupportedReason)
      return
    }
    if (needsWorkerForSourceBuild) {
      toast.error(t('templateConfig.sourceBuildWorkerRequired.toastBlocked'))
      return
    }
    if (noTargetSelected) {
      toast.error(t('templateConfig.noTarget.toastBlocked'))
      return
    }
    if (isLoadingServices) {
      toast.error(t('templateConfig.toast.waitDatabases'))
      return
    }
    if (isServicesError) {
      toast.error(t('templateConfig.toast.reloadDatabases'))
      return
    }
    if (providedEnvironmentVariables === null) {
      toast.error(t('templateConfig.toast.waitProvidedVars'))
      return
    }
    const blockedIndex = data.environmentVariables.findIndex((variable) =>
      isNonOverridableProvidedEnvironmentVariable(
        variable.key,
        providedEnvironmentVariables
      )
    )
    if (blockedIndex >= 0) {
      form.setError(`environmentVariables.${blockedIndex}.key`, {
        type: 'manual',
        message: t('templateConfig.validation.providedVariableBlocked'),
      })
      toast.error(t('templateConfig.toast.removeManagedVar'))
      return
    }
    const missingServiceRequirements = getTemplateServiceRequirements(
      template.services,
      availableServices,
      data.storageServices || [],
      t
    ).filter((requirement) => !requirement.isSatisfied)
    if (missingServiceRequirements.length > 0) {
      toast.error(
        t('templateConfig.toast.missingRequiredDatabases', {
          databases: missingServiceRequirements
            .map((requirement) => requirement.label)
            .join(', '),
        })
      )
      return
    }

    // Creation selects the new service immediately, but the submitted value
    // remains the form's visible selection so a later deselect is respected.
    const allServiceIds = Array.from(new Set(data.storageServices || []))

    // No connection selected → one-click public-repo deploy. The backend forks
    // the template when a connection is present, and deploys straight from the
    // template's public source repo when it isn't. Repository name/owner only
    // matter in fork mode, so they're omitted otherwise.
    const usePublicRepo = data.gitProviderConnectionId == null
    const runtimeOverrides =
      template.image && data.runtime
        ? templateRuntimeOverrides(data.runtime)
        : undefined

    const body: CreateProjectFromTemplateRequest = {
      delivery_provider: deliveryProvider,
      template_slug: template.slug,
      project_name: data.projectName,
      git_provider_connection_id: data.gitProviderConnectionId ?? undefined,
      repository_name: usePublicRepo ? undefined : data.repositoryName,
      repository_owner: usePublicRepo
        ? undefined
        : data.repositoryOwner || undefined,
      private: data.private,
      // Auto-deploy on push is only possible against a fork we own.
      automatic_deploy: usePublicRepo ? false : data.automaticDeploy,
      storage_service_ids: allServiceIds,
      ...(effectiveTargetSshServerId != null
        ? { target_ssh_server_id: effectiveTargetSshServerId }
        : {}),
      ...runtimeOverrides,
      environment_variables: data.environmentVariables
        .filter((env) => env.key && env.value)
        .map((env) => ({
          name: env.key,
          value: env.value,
          is_secret: env.isSecret,
        })),
    }

    createFromTemplateMutation.mutate({ body })
  }

  // Add environment variable
  const addEnvironmentVariable = () => {
    const currentVars = form.getValues('environmentVariables') || []
    form.setValue(
      'environmentVariables',
      [...currentVars, { key: '', value: '', isSecret: false }],
      { shouldValidate: false }
    )
  }

  // Remove environment variable
  const removeEnvironmentVariable = (index: number) => {
    const currentVars = form.getValues('environmentVariables') || []
    form.setValue(
      'environmentVariables',
      currentVars.filter((_, i) => i !== index)
    )
  }

  const watchedServices =
    useWatch({ control: form.control, name: 'storageServices' }) ??
    EMPTY_SERVICE_IDS
  const watchedEnvVars = useWatch({
    control: form.control,
    name: 'environmentVariables',
  })
  const watchedRuntime = useWatch({
    control: form.control,
    name: 'runtime',
  })
  const watchedConnectionId = useWatch({
    control: form.control,
    name: 'gitProviderConnectionId',
  })
  const serviceRequirements = useMemo(
    () =>
      getTemplateServiceRequirements(
        template.services,
        availableServices,
        watchedServices,
        t
      ),
    [template.services, availableServices, watchedServices, t]
  )
  const missingServiceRequirements = serviceRequirements.filter(
    (requirement) => !requirement.isSatisfied
  )

  // Public-repo (one-click) mode when no Git connection is selected. The
  // fork-only fields (repository name/owner/visibility) are hidden in this mode.
  const usePublicRepo = watchedConnectionId == null

  // Image-based template flag (`isImageTemplate`) is hoisted above so the
  // deploy-target guard can distinguish prebuilt images from source builds.
  const effectiveRuntime = watchedRuntime ?? templateRuntimeDefaults(template)

  // Check if required env vars are filled
  const missingRequiredVars = useMemo(() => {
    const requiredEnvVars = configurableTemplateEnvVars.filter(
      (environmentVariable) => environmentVariable.required
    )
    return requiredEnvVars.filter((required) => {
      const current = (watchedEnvVars ?? []).find(
        (environmentVariable) => environmentVariable.key === required.name
      )
      return !current?.value
    })
  }, [configurableTemplateEnvVars, watchedEnvVars])

  if (isLoadingConnections && !isImageTemplate) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  // No early dead-end when there's no Git connection. A brand-new user with no
  // provider linked can still deploy the demo directly from the template's
  // public source repo (one-click activation). The connection picker below
  // becomes optional and the form deploys in public-repo mode.

  return (
    <div className={cn('space-y-6', className)}>
      {verificationDialog}
      {joinGroupDialog}
      {/* Template Info Header */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <TemplateImage
                imageUrl={template.image_url}
                preset={template.preset}
                alt={template.name}
                className="h-12 w-12"
                imgClassName="h-10 w-10"
                fallbackClassName="h-6 w-6"
              />
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  {template.name}
                  {template.is_featured && (
                    <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                  )}
                </CardTitle>
                <CardDescription>
                  {localizeTemplateDescription(
                    template.slug,
                    template.description,
                    t
                  )}
                </CardDescription>
              </div>
            </div>
            <Badge variant="secondary">{template.preset}</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {template.tags.map((tag) => (
              <Badge key={tag} variant="outline" className="text-xs">
                {localizeTemplateTag(tag, t)}
              </Badge>
            ))}
          </div>
          {template.features.length > 0 && (
            <div className="mt-3 text-sm text-muted-foreground">
              <strong className="text-foreground">
                {t('templateConfig.header.featuresLabel')}
              </strong>{' '}
              {template.features.join(' · ')}
            </div>
          )}
          {template.services.length > 0 && (
            <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
              <Database className="h-4 w-4" />
              <span>
                {t('templateConfig.header.requires', {
                  services: template.services.join(', '),
                })}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(handleSubmit, (formErrors) => {
            if (formErrors.runtime) setRuntimeOpen(true)
            toast.error(t('templateConfig.toast.reviewHighlightedFields'))
          })}
          className="space-y-6"
        >
          {/* Project Configuration */}
          <Card>
            <CardHeader>
              <CardTitle>{t('templateConfig.serviceConfig.title')}</CardTitle>
              <CardDescription>
                {t('templateConfig.serviceConfig.description')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="projectName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('templateConfig.serviceConfig.nameLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder={t(
                          'templateConfig.serviceConfig.namePlaceholder'
                        )}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Image-based template: deploys a prebuilt image directly. No
                  Git source/connection needed, so the whole source picker is
                  replaced by an expandable runtime-defaults card. */}
              {isImageTemplate && (
                <Collapsible
                  open={runtimeOpen}
                  onOpenChange={setRuntimeOpen}
                  className="overflow-hidden rounded-lg border border-primary/25 bg-primary/[0.035]"
                >
                  <CollapsibleTrigger asChild>
                    <button
                      type="button"
                      className="group flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-primary/[0.055] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                    >
                      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border border-primary/20 bg-background/70 text-primary shadow-sm">
                        <Rocket className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1 space-y-1">
                        <span className="block text-sm font-medium">
                          {t('templateConfig.runtime.instantDeployTitle')}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {t('templateConfig.runtime.pullsPrefix')}{' '}
                          <code className="rounded bg-muted px-1 py-0.5 text-[11px] text-foreground">
                            {effectiveRuntime.image}
                          </code>{' '}
                          {t('templateConfig.runtime.pullsSuffix')}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {runtimeProfileSummary(
                            effectiveRuntime,
                            t,
                            formatNumber
                          )}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2 pt-1 text-xs font-medium text-muted-foreground">
                        {t('templateConfig.runtime.configure')}
                        <ChevronDown className="size-4 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                      </span>
                    </button>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="border-t border-primary/15 bg-background/45 px-4 py-4">
                      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <p className="text-sm font-medium">
                            {t('templateConfig.runtime.defaultsTitle')}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {t('templateConfig.runtime.defaultsDescription')}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 self-start text-xs text-muted-foreground"
                          onClick={() =>
                            form.setValue(
                              'runtime',
                              templateRuntimeDefaults(template),
                              {
                                shouldDirty: true,
                                shouldValidate: true,
                              }
                            )
                          }
                        >
                          <RotateCcw className="mr-1.5 size-3.5" />
                          {t('templateConfig.runtime.resetDefaults')}
                        </Button>
                      </div>

                      <div className="grid gap-4 md:grid-cols-2">
                        <FormField
                          control={form.control}
                          name="runtime.image"
                          render={({ field }) => (
                            <FormItem className="md:col-span-2">
                              <FormLabel>
                                {t('templateConfig.runtime.imageLabel')}
                              </FormLabel>
                              <FormControl>
                                <Input
                                  {...field}
                                  className="font-mono text-sm"
                                  autoCapitalize="none"
                                  autoCorrect="off"
                                  spellCheck={false}
                                  placeholder="registry.example.com/org/app:v1.0.0"
                                />
                              </FormControl>
                              <FormDescription>
                                {t('templateConfig.runtime.imageDescription')}
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="runtime.command"
                          render={({ field }) => (
                            <FormItem className="md:col-span-2">
                              <FormLabel>
                                {t('templateConfig.runtime.commandLabel')}
                              </FormLabel>
                              <FormControl>
                                <Textarea
                                  {...field}
                                  rows={2}
                                  className="resize-y font-mono text-sm"
                                  placeholder={'start\n--optimized'}
                                  autoCapitalize="none"
                                  autoCorrect="off"
                                  spellCheck={false}
                                />
                              </FormControl>
                              <FormDescription>
                                {t('templateConfig.runtime.commandDescription')}
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="runtime.cpuRequest"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>
                                {t('templateConfig.runtime.cpuRequestLabel')}
                              </FormLabel>
                              <FormControl>
                                <Input
                                  {...field}
                                  type="number"
                                  min="0.01"
                                  step="0.01"
                                  inputMode="decimal"
                                  placeholder="0.5"
                                />
                              </FormControl>
                              <FormDescription>
                                {t(
                                  'templateConfig.runtime.cpuRequestDescription'
                                )}
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="runtime.cpuLimit"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>
                                {t('templateConfig.runtime.cpuLimitLabel')}
                              </FormLabel>
                              <FormControl>
                                <Input
                                  {...field}
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  inputMode="decimal"
                                  placeholder="1"
                                />
                              </FormControl>
                              <FormDescription>
                                {t(
                                  'templateConfig.runtime.cpuLimitDescription'
                                )}
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="runtime.memoryRequest"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>
                                {t('templateConfig.runtime.memoryRequestLabel')}
                              </FormLabel>
                              <FormControl>
                                <Input
                                  {...field}
                                  type="number"
                                  min="1"
                                  step="1"
                                  inputMode="numeric"
                                  placeholder="512"
                                />
                              </FormControl>
                              <FormDescription>
                                {t(
                                  'templateConfig.runtime.memoryRequestDescription'
                                )}
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="runtime.memoryLimit"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>
                                {t('templateConfig.runtime.memoryLimitLabel')}
                              </FormLabel>
                              <FormControl>
                                <Input
                                  {...field}
                                  type="number"
                                  min="0"
                                  step="1"
                                  inputMode="numeric"
                                  placeholder="1536"
                                />
                              </FormControl>
                              <FormDescription>
                                {t(
                                  'templateConfig.runtime.memoryLimitDescription'
                                )}
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="runtime.exposedPort"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>
                                {t('templateConfig.runtime.portLabel')}
                              </FormLabel>
                              <FormControl>
                                <Input
                                  {...field}
                                  type="number"
                                  min="1"
                                  max="65535"
                                  step="1"
                                  inputMode="numeric"
                                  placeholder="8080"
                                />
                              </FormControl>
                              <FormDescription>
                                {t('templateConfig.runtime.portDescription')}
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="runtime.healthCheckPath"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>
                                {t(
                                  'templateConfig.runtime.healthCheckPathLabel'
                                )}
                              </FormLabel>
                              <FormControl>
                                <Input
                                  {...field}
                                  className="font-mono text-sm"
                                  autoCapitalize="none"
                                  autoCorrect="off"
                                  spellCheck={false}
                                  placeholder="/health"
                                />
                              </FormControl>
                              <FormDescription>
                                {t(
                                  'templateConfig.runtime.healthCheckPathDescription'
                                )}
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              )}

              {!isImageTemplate && (
                <FormField
                  control={form.control}
                  name="gitProviderConnectionId"
                  render={({ field }) => {
                    const conns = connectionsData?.connections ?? []
                    const setValue = (id: number) => field.onChange(id)

                    // No connection: deploy straight from the template's public
                    // source repo. This is the one-click activation path — no Git
                    // account required. We surface a "connect to fork instead"
                    // affordance for users who want their own copy.
                    if (conns.length === 0) {
                      return (
                        <FormItem>
                          <FormLabel>
                            {t('templateConfig.git.sourceLabel')}
                          </FormLabel>
                          <div className="flex items-start gap-3 rounded-md border bg-muted/50 px-3 py-3">
                            <Rocket className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                            <div className="space-y-1">
                              <p className="text-sm font-medium">
                                {t('templateConfig.git.publicSourceTitle')}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {t('templateConfig.git.publicSourceDescPrefix')}{' '}
                                <button
                                  type="button"
                                  onClick={() => navigate('/git-providers')}
                                  className="underline underline-offset-2 hover:text-foreground"
                                >
                                  {t('templateConfig.git.connectProviderLink')}
                                </button>{' '}
                                {t('templateConfig.git.publicSourceDescSuffix')}
                              </p>
                            </div>
                          </div>
                          <FormMessage />
                        </FormItem>
                      )
                    }

                    // Single connection: render as a read-only chip. The form
                    // value is auto-set in the existing useEffect that picks
                    // the first connection on mount, so no extra wiring needed.
                    if (conns.length === 1) {
                      const only = conns[0]
                      return (
                        <FormItem>
                          <FormLabel>
                            {t('templateConfig.git.providerLabel')}
                          </FormLabel>
                          <div className="flex items-center gap-2 rounded-md border bg-muted/50 px-3 py-2">
                            <ProviderIcon
                              providerType={providerTypeForConnection(only)}
                            />
                            <span className="font-medium">
                              {only.account_name}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              ({only.account_type})
                            </span>
                          </div>
                          <FormDescription>
                            {t(
                              'templateConfig.git.connectedAccountDescription'
                            )}
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )
                    }

                    // 2-4 connections: radio cards (clickable rows). Easier to
                    // scan than a dropdown when the list is short.
                    if (conns.length >= 2 && conns.length <= 4) {
                      return (
                        <FormItem>
                          <FormLabel>
                            {t('templateConfig.git.providerLabel')}
                          </FormLabel>
                          <FormControl>
                            <RadioGroup
                              value={field.value?.toString() ?? ''}
                              onValueChange={(v) => setValue(parseInt(v, 10))}
                              className="gap-2"
                            >
                              {conns.map((conn: ConnectionResponse) => {
                                const id = `git-conn-${conn.id}`
                                const checked = field.value === conn.id
                                return (
                                  <Label
                                    key={conn.id}
                                    htmlFor={id}
                                    className={cn(
                                      'flex cursor-pointer items-center gap-3 rounded-md border p-3 transition-colors hover:bg-accent/50',
                                      checked && 'border-primary bg-accent/50'
                                    )}
                                  >
                                    <RadioGroupItem
                                      id={id}
                                      value={conn.id.toString()}
                                    />
                                    <ProviderIcon
                                      providerType={providerTypeForConnection(
                                        conn
                                      )}
                                    />
                                    <span className="font-medium">
                                      {conn.account_name}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                      ({conn.account_type})
                                    </span>
                                  </Label>
                                )
                              })}
                            </RadioGroup>
                          </FormControl>
                          <FormDescription>
                            {t('templateConfig.git.selectedAccountDescription')}
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )
                    }

                    // 5+ connections: fall back to a select dropdown.
                    return (
                      <FormItem>
                        <FormLabel>
                          {t('templateConfig.git.providerLabel')}
                        </FormLabel>
                        <Select
                          value={field.value?.toString()}
                          onValueChange={(v) => setValue(parseInt(v, 10))}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue
                                placeholder={t(
                                  'templateConfig.git.selectConnectionPlaceholder'
                                )}
                              />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {conns.map((conn: ConnectionResponse) => (
                              <SelectItem
                                key={conn.id}
                                value={conn.id.toString()}
                              >
                                <div className="flex items-center gap-2">
                                  <ProviderIcon
                                    providerType={providerTypeForConnection(
                                      conn
                                    )}
                                  />
                                  <span>{conn.account_name}</span>
                                  <span className="text-xs text-muted-foreground">
                                    ({conn.account_type})
                                  </span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormDescription>
                          {t('templateConfig.git.connectedAccountDescription')}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )
                  }}
                />
              )}

              {/* Repository name/owner/visibility only apply when forking into
                  a Git account. In public-repo (one-click) mode there's no fork,
                  so these are hidden to keep the path frictionless. */}
              {!isImageTemplate && !usePublicRepo && (
                <FormField
                  control={form.control}
                  name="repositoryName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('templateConfig.git.repositoryNameLabel')}
                      </FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="my-awesome-project" />
                      </FormControl>
                      <FormDescription>
                        {t('templateConfig.git.repositoryNameDescription')}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {!usePublicRepo && (
                <FormField
                  control={form.control}
                  name="repositoryOwner"
                  render={({ field }) => {
                    const selectedConnection =
                      connectionsData?.connections?.find(
                        (c: ConnectionResponse) => c.id === watchedConnectionId
                      )
                    return (
                      <FormItem>
                        <FormLabel>
                          {t('templateConfig.git.repositoryOwnerLabel')}
                        </FormLabel>
                        <Select
                          value={field.value || '_personal'}
                          onValueChange={(v) =>
                            field.onChange(v === '_personal' ? undefined : v)
                          }
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue
                                placeholder={t(
                                  'templateConfig.git.repositoryOwnerPlaceholder'
                                )}
                              />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="_personal">
                              <div className="flex items-center gap-2">
                                <User className="h-4 w-4" />
                                <span>
                                  {t('templateConfig.git.personalAccount')}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  {t('templateConfig.git.personalAccountHint')}
                                </span>
                              </div>
                            </SelectItem>
                            {selectedConnection &&
                              selectedConnection.account_type ===
                                'Organization' && (
                                <SelectItem
                                  value={selectedConnection.account_name}
                                >
                                  <div className="flex items-center gap-2">
                                    <Building2 className="h-4 w-4" />
                                    <span>
                                      {selectedConnection.account_name}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                      {t('templateConfig.git.organizationHint')}
                                    </span>
                                  </div>
                                </SelectItem>
                              )}
                          </SelectContent>
                        </Select>
                        <FormDescription>
                          {t('templateConfig.git.repositoryOwnerDescription')}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )
                  }}
                />
              )}

              {/* Repository URL Preview (fork mode only) */}
              {!usePublicRepo && (
                <RepositoryPreview
                  repositoryName={repositoryNameWatch}
                  repositoryOwner={repositoryOwnerWatch}
                  connection={connectionsData?.connections?.find(
                    (c: ConnectionResponse) => c.id === watchedConnectionId
                  )}
                />
              )}

              {!usePublicRepo && (
                <div className="flex flex-col gap-4 sm:flex-row">
                  <FormField
                    control={form.control}
                    name="private"
                    render={({ field }) => (
                      <FormItem className="flex-1 flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel className="flex items-center gap-2">
                            <Lock className="h-4 w-4" />
                            {t('templateConfig.git.privateRepoLabel')}
                          </FormLabel>
                          <p className="text-sm text-muted-foreground">
                            {t('templateConfig.git.privateRepoDescription')}
                          </p>
                        </div>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="automaticDeploy"
                    render={({ field }) => (
                      <FormItem className="flex-1 flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel className="flex items-center gap-2">
                            <GitBranch className="h-4 w-4" />
                            {t('templateConfig.git.autoDeployLabel')}
                          </FormLabel>
                          <p className="text-sm text-muted-foreground">
                            {t('templateConfig.git.autoDeployDescription')}
                          </p>
                        </div>
                      </FormItem>
                    )}
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Databases */}
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5">
                  <CardTitle>{t('templateConfig.databases.title')}</CardTitle>
                  <CardDescription>
                    {t('templateConfig.databases.description')}
                  </CardDescription>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isLoadingServices || isServicesError}
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      {t('templateConfig.databases.addButton')}
                      <ChevronDown className="h-4 w-4 ml-1" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-64">
                    {addServiceTypes.map((type) => {
                      const selectedOfType = availableServices.find(
                        (service) =>
                          watchedServices.includes(service.id) &&
                          normalizeTemplateServiceType(service.service_type) ===
                            type.id
                      )
                      return (
                        <DropdownMenuItem
                          key={type.id}
                          onClick={() => {
                            setSelectedServiceType(type.id)
                            setIsCreateServiceDialogOpen(true)
                          }}
                          className="flex items-center gap-3 py-2.5"
                        >
                          <ServiceLogo service={type.id} className="h-6 w-6" />
                          <div className="flex min-w-0 flex-1 flex-col">
                            <span className="font-medium">{type.name}</span>
                            <span className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                              {selectedOfType
                                ? t(
                                    'templateConfig.databases.replacesExisting',
                                    { name: selectedOfType.name }
                                  )
                                : type.description}
                            </span>
                          </div>
                        </DropdownMenuItem>
                      )
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingServices && (
                <div className="flex items-center gap-2 rounded-md border p-4 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t('templateConfig.databases.loading')}
                </div>
              )}

              {isServicesError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                    <span>{t('templateConfig.databases.loadError')}</span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void refetchServices()}
                    >
                      {t('templateConfig.databases.retry')}
                    </Button>
                  </AlertDescription>
                </Alert>
              )}

              {!isLoadingServices &&
                !isServicesError &&
                serviceRequirements.length > 0 && (
                  <div className="mb-5 space-y-3 rounded-lg border border-primary/25 bg-primary/[0.035] p-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-primary/25 bg-background">
                        <Database className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">
                          {t('templateConfig.databases.requiredTitle')}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t('templateConfig.databases.requiredDescription')}
                        </p>
                      </div>
                    </div>

                    {serviceRequirements.map((requirement) => (
                      <div
                        key={requirement.key}
                        className="rounded-md border bg-background/80 p-3"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          {requirement.serviceType ? (
                            <ServiceLogo
                              service={requirement.serviceType}
                              className="h-6 w-6"
                            />
                          ) : (
                            <Database className="h-6 w-6 text-muted-foreground" />
                          )}
                          <span className="text-sm font-medium">
                            {requirement.label}
                          </span>
                          <Badge
                            variant={
                              requirement.isSatisfied ? 'secondary' : 'outline'
                            }
                            className={cn(
                              'ml-auto',
                              requirement.isSatisfied &&
                                'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            )}
                          >
                            {requirement.isSatisfied
                              ? t('templateConfig.databases.badgeSelected')
                              : t('templateConfig.databases.badgeRequired')}
                          </Badge>
                        </div>

                        {requirement.isSatisfied ? (
                          <div className="mt-3 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-4 w-4" />
                            <span>
                              {t(
                                'templateConfig.databases.linkedAutomatically',
                                {
                                  names: requirement.selectedServices
                                    .map((service) => service.name)
                                    .join(', '),
                                }
                              )}
                            </span>
                          </div>
                        ) : requirement.availableServices.length > 0 ? (
                          <div className="mt-3 space-y-2">
                            <p className="text-xs text-muted-foreground">
                              {t('templateConfig.databases.selectExisting', {
                                label: requirement.label,
                              })}
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {requirement.availableServices.map((service) => (
                                <Button
                                  key={service.id}
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() =>
                                    handleServiceToggle(service.id)
                                  }
                                >
                                  <CheckCircle2 className="mr-2 h-4 w-4" />
                                  {t('templateConfig.databases.selectService', {
                                    name: service.name,
                                  })}
                                </Button>
                              ))}
                            </div>
                          </div>
                        ) : requirement.serviceType ? (
                          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-xs text-muted-foreground">
                              {t('templateConfig.databases.noneOfTypeYet', {
                                label: requirement.label,
                              })}
                            </p>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => {
                                if (!requirement.serviceType) return
                                setSelectedServiceType(requirement.serviceType)
                                setIsCreateServiceDialogOpen(true)
                              }}
                            >
                              <Plus className="mr-2 h-4 w-4" />
                              {t('templateConfig.databases.createService', {
                                label: requirement.label,
                              })}
                            </Button>
                          </div>
                        ) : (
                          <p className="mt-3 text-xs text-destructive">
                            {t('templateConfig.databases.noBuiltInCreator')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

              {availableServices.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {availableServices.map((service: ExternalServiceInfo) => {
                    const isSelected = watchedServices.includes(service.id)
                    return (
                      <Card
                        key={service.id}
                        role="checkbox"
                        tabIndex={0}
                        aria-checked={isSelected}
                        className={cn(
                          'cursor-pointer transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                          isSelected && 'ring-2 ring-primary'
                        )}
                        onClick={() => handleServiceToggle(service.id)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            handleServiceToggle(service.id)
                          }
                        }}
                      >
                        <CardHeader className="pb-3">
                          <div className="flex items-center gap-3">
                            <ServiceLogo service={service.service_type} />
                            <div>
                              <CardTitle className="text-sm">
                                {service.name}
                              </CardTitle>
                              <CardDescription className="text-xs">
                                {t('templateConfig.databases.serviceMeta', {
                                  type: service.service_type,
                                  date: formatDate(service.created_at, 'date'),
                                })}
                              </CardDescription>
                            </div>
                          </div>
                        </CardHeader>
                      </Card>
                    )
                  })}
                </div>
              )}

              {!isLoadingServices &&
                !isServicesError &&
                availableServices.length === 0 &&
                serviceRequirements.length === 0 && (
                  <div className="text-center py-8">
                    <Database className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
                    <p className="text-sm text-muted-foreground">
                      {t('templateConfig.databases.emptyTitle')}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {t('templateConfig.databases.emptyDescription')}
                    </p>
                  </div>
                )}
            </CardContent>
          </Card>

          {/* Environment Variables */}
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5">
                  <CardTitle>{t('templateConfig.envVars.title')}</CardTitle>
                  <CardDescription>
                    {t('templateConfig.envVars.description')}
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addEnvironmentVariable}
                >
                  <Plus className="size-4 shrink-0" />
                  {t('templateConfig.envVars.addButton')}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <ProvidedEnvironmentVariables
                preset={template.preset}
                databases={watchedServices
                  .map((serviceId) =>
                    availableServices.find(
                      (service) => service.id === serviceId
                    )
                  )
                  .filter((service): service is ExternalServiceInfo =>
                    Boolean(service)
                  )
                  .map((service) => ({
                    id: service.id,
                    name: service.name,
                    serviceType: service.service_type,
                  }))}
                onVariablesChange={setProvidedEnvironmentVariables}
              />

              {missingRequiredVars.length > 0 && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    {t('templateConfig.envVars.missingRequired', {
                      names: missingRequiredVars.map((v) => v.name).join(', '),
                    })}
                  </AlertDescription>
                </Alert>
              )}

              {watchedEnvVars.length > 0 ? (
                <div className="overflow-hidden rounded-lg border border-border/60">
                  <div className="hidden grid-cols-[minmax(0,5fr)_minmax(0,7fr)_auto] gap-4 border-b border-border/60 bg-muted/30 px-4 py-2 text-sm font-medium text-muted-foreground lg:grid">
                    <div>{t('templateConfig.envVars.columnVariable')}</div>
                    <div>{t('templateConfig.envVars.columnValue')}</div>
                    <div className="w-28">
                      {t('templateConfig.envVars.columnAccess')}
                    </div>
                  </div>
                  <div className="divide-y divide-border/60">
                    {watchedEnvVars.map((envVar, index) => {
                      const templateVar = configurableTemplateEnvVars.find(
                        (e) => e.name === envVar.key
                      )
                      return (
                        <div
                          key={index}
                          className="grid gap-3 px-4 py-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)_auto] lg:items-start lg:gap-4"
                        >
                          <FormField
                            control={form.control}
                            name={`environmentVariables.${index}.key`}
                            render={({ field }) => (
                              <FormItem className="min-w-0 space-y-1.5">
                                <FormLabel className="text-base sm:text-sm lg:sr-only">
                                  {t('templateConfig.envVars.columnVariable')}
                                </FormLabel>
                                <div className="flex min-w-0 items-center gap-1.5">
                                  <FormControl>
                                    <Input
                                      {...field}
                                      placeholder="VARIABLE_NAME"
                                      readOnly={!!templateVar}
                                      className={cn(
                                        'min-w-0 font-mono',
                                        templateVar && 'bg-muted'
                                      )}
                                      autoCapitalize="none"
                                      autoCorrect="off"
                                      spellCheck={false}
                                    />
                                  </FormControl>
                                  {templateVar?.required && (
                                    <div
                                      className="shrink-0 text-sm text-muted-foreground"
                                      title={t(
                                        'templateConfig.envVars.required'
                                      )}
                                    >
                                      <span aria-hidden="true">*</span>
                                      <span className="sr-only">
                                        {t('templateConfig.envVars.required')}
                                      </span>
                                    </div>
                                  )}
                                </div>
                                {templateVar?.description && (
                                  <p className="text-pretty text-base text-muted-foreground sm:text-sm">
                                    {localizeTemplateEnvDescription(
                                      envVar.key,
                                      templateVar.description,
                                      t
                                    )}
                                  </p>
                                )}
                                <FormMessage />
                                <ProvidedEnvironmentVariableWarning
                                  variableName={envVar.key}
                                  providedVariables={
                                    providedEnvironmentVariables ?? []
                                  }
                                />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name={`environmentVariables.${index}.value`}
                            render={({ field }) => {
                              const generator = templateVar?.default_generator
                              const handleGenerate = () => {
                                const value = runGenerator(generator, {
                                  repositoryName:
                                    form.getValues('repositoryName'),
                                  base: deploymentUrlBase,
                                })
                                if (!value) {
                                  toast.error(
                                    generator === 'app_url'
                                      ? t(
                                          'templateConfig.envVars.enterRepoNameFirst'
                                        )
                                      : t(
                                          'templateConfig.envVars.generateFailed'
                                        )
                                  )
                                  return
                                }
                                form.setValue(
                                  `environmentVariables.${index}.value`,
                                  value,
                                  {
                                    shouldValidate: true,
                                  }
                                )
                                autoGeneratedRef.current = {
                                  ...autoGeneratedRef.current,
                                  [templateVar!.name]: value,
                                }
                              }
                              return (
                                <FormItem className="min-w-0 space-y-1.5">
                                  <FormLabel className="text-base sm:text-sm lg:sr-only">
                                    {t('templateConfig.envVars.columnValue')}
                                  </FormLabel>
                                  <div className="relative">
                                    <FormControl>
                                      <Input
                                        {...field}
                                        type={
                                          envVar.isSecret && !showSecrets[index]
                                            ? 'password'
                                            : 'text'
                                        }
                                        placeholder={
                                          templateVar?.example ||
                                          t(
                                            'templateConfig.envVars.valuePlaceholder'
                                          )
                                        }
                                        className={cn(
                                          'font-mono',
                                          generator &&
                                            envVar.isSecret &&
                                            'pr-20',
                                          generator &&
                                            !envVar.isSecret &&
                                            'pr-10',
                                          !generator &&
                                            envVar.isSecret &&
                                            'pr-10'
                                        )}
                                      />
                                    </FormControl>
                                    {generator && (
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className={cn(
                                          'absolute top-0 h-full px-2',
                                          envVar.isSecret
                                            ? 'right-9'
                                            : 'right-0'
                                        )}
                                        onClick={handleGenerate}
                                        title={
                                          generator === 'app_url'
                                            ? t(
                                                'templateConfig.envVars.generateFromRepoTitle'
                                              )
                                            : t(
                                                'templateConfig.envVars.generateRandomTitle'
                                              )
                                        }
                                        aria-label={
                                          generator === 'app_url'
                                            ? t(
                                                'templateConfig.envVars.generateFromRepoTitle'
                                              )
                                            : t(
                                                'templateConfig.envVars.generateRandomTitle'
                                              )
                                        }
                                      >
                                        <Sparkles className="h-4 w-4" />
                                      </Button>
                                    )}
                                    {envVar.isSecret && (
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="absolute right-0 top-0 h-full px-3"
                                        onClick={() =>
                                          setShowSecrets((prev) => ({
                                            ...prev,
                                            [index]: !prev[index],
                                          }))
                                        }
                                        aria-label={
                                          showSecrets[index]
                                            ? t(
                                                'templateConfig.envVars.hideSecretAria'
                                              )
                                            : t(
                                                'templateConfig.envVars.showSecretAria'
                                              )
                                        }
                                      >
                                        {showSecrets[index] ? (
                                          <EyeOff className="h-4 w-4" />
                                        ) : (
                                          <Eye className="h-4 w-4" />
                                        )}
                                      </Button>
                                    )}
                                  </div>
                                  <FormMessage />
                                </FormItem>
                              )
                            }}
                          />
                          <FormField
                            control={form.control}
                            name={`environmentVariables.${index}.isSecret`}
                            render={({ field }) => (
                              <div className="flex min-h-10 items-center gap-1 lg:w-28">
                                <FormItem className="flex min-w-0 flex-1 items-center gap-2 space-y-0">
                                  <FormControl>
                                    <Checkbox
                                      checked={field.value}
                                      onCheckedChange={field.onChange}
                                    />
                                  </FormControl>
                                  <FormLabel className="text-base font-normal sm:text-sm">
                                    {t('templateConfig.envVars.secretLabel')}
                                  </FormLabel>
                                </FormItem>
                                {!templateVar && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() =>
                                      removeEnvironmentVariable(index)
                                    }
                                    className="relative size-8 shrink-0 p-0 text-muted-foreground hover:text-destructive"
                                    aria-label={t(
                                      'templateConfig.envVars.removeAria',
                                      { index: index + 1 }
                                    )}
                                    title={t(
                                      'templateConfig.envVars.removeTitle'
                                    )}
                                  >
                                    <span
                                      className="pointer-fine:hidden absolute top-1/2 left-1/2 size-[max(100%,3rem)] -translate-1/2"
                                      aria-hidden="true"
                                    />
                                    <X className="size-4 shrink-0" />
                                  </Button>
                                )}
                              </div>
                            )}
                          />
                        </div>
                      )
                    })}
                  </div>
                </div>
              ) : (
                <div className="text-center py-8">
                  <Settings className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
                  <p className="text-sm text-muted-foreground">
                    {t('templateConfig.envVars.emptyTitle')}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {t('templateConfig.envVars.emptyDescription')}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    onClick={addEnvironmentVariable}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    {t('templateConfig.envVars.addFirstButton')}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Deploy target */}
          <DeployTargetSelector
            value={effectiveTargetSshServerId}
            onChange={setTargetSshServerId}
            disabled={createFromTemplateMutation.isPending}
            unsupportedReason={sshUnsupportedReason}
          />

          {/* Actions */}
          <DeliveryProjectOption
            value={deliveryProvider}
            onChange={setDeliveryProvider}
          />
          {needsWorkerForSourceBuild && (
            <Alert variant="warning">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>
                {t('templateConfig.sourceBuildWorkerRequired.title')}
              </AlertTitle>
              <AlertDescription className="space-y-3">
                <p>{t('templateConfig.sourceBuildWorkerRequired.body')}</p>
                {(template.databases.length > 0 ||
                  template.services.length > 0) && (
                  <p>{t('templateConfig.noTarget.managedDbNote')}</p>
                )}
                {canManageNodes ? (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button asChild size="sm">
                      <Link to={WORKER_NODES_URL}>
                        {t('templateConfig.noTarget.addWorkerNode')}
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <p className="font-medium">{t('workerBanner.askAdmin')}</p>
                )}
              </AlertDescription>
            </Alert>
          )}
          {noTargetSelected && (
            <Alert variant="warning">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>{t('templateConfig.noTarget.title')}</AlertTitle>
              <AlertDescription className="space-y-3">
                <p>
                  {sshCount > 0
                    ? t('templateConfig.noTarget.selectSshBody')
                    : t('templateConfig.noTarget.noTargetsBody')}
                </p>
                {(template.databases.length > 0 ||
                  template.services.length > 0) && (
                  <p>{t('templateConfig.noTarget.managedDbNote')}</p>
                )}
                {canManageSsh || canManageNodes ? (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    {canManageSsh && (
                      <Button asChild size="sm">
                        <Link to={SSH_SERVERS_URL}>
                          {t('templateConfig.noTarget.addSshServer')}
                        </Link>
                      </Button>
                    )}
                    {canManageNodes && (
                      <Button
                        asChild
                        size="sm"
                        variant={canManageSsh ? 'outline' : 'default'}
                      >
                        <Link to={WORKER_NODES_URL}>
                          {t('templateConfig.noTarget.addWorkerNode')}
                        </Link>
                      </Button>
                    )}
                  </div>
                ) : (
                  <p className="font-medium">{t('workerBanner.askAdmin')}</p>
                )}
              </AlertDescription>
            </Alert>
          )}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
            {targetGroup && (
              <p className="text-sm text-muted-foreground sm:mr-auto">
                {t('templateConfig.actions.willJoinGroup', {
                  name: targetGroup.name,
                })}
              </p>
            )}
            {onCancel && (
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={createFromTemplateMutation.isPending}
              >
                {t('templateConfig.actions.cancel')}
              </Button>
            )}
            <Button
              type="submit"
              disabled={
                createFromTemplateMutation.isPending ||
                missingRequiredVars.length > 0 ||
                missingServiceRequirements.length > 0 ||
                deploymentBlocked
              }
            >
              {createFromTemplateMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t('templateConfig.actions.creating')}
                </>
              ) : (
                <>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  {t('templateConfig.actions.create')}
                </>
              )}
            </Button>
          </div>
        </form>
      </Form>

      {/* Create Service Dialog */}
      <CreateServiceDialog
        open={isCreateServiceDialogOpen && !!selectedServiceType}
        onOpenChange={(open) => {
          setIsCreateServiceDialogOpen(open)
          if (!open) setSelectedServiceType(null)
        }}
        serviceType={selectedServiceType || 'postgres'}
        successMessage={(service) =>
          t('templateConfig.databases.createdSuccess', { name: service.name })
        }
        onSuccess={(service: ExternalServiceInfo) => {
          setIsCreateServiceDialogOpen(false)
          setSelectedServiceType(null)
          setNewlyCreatedServices((previousServices) => {
            if (
              previousServices.some(
                (existingService) => existingService.id === service.id
              )
            ) {
              return previousServices
            }
            return [...previousServices, service]
          })
          linkCreatedDatabase(service)
          void refetchServices()
        }}
      />
    </div>
  )
}
