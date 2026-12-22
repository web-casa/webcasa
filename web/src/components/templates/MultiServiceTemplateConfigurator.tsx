// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  useForm,
  useWatch,
  type Path,
  type UseFormReturn,
} from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod/v4'
import { toast } from 'sonner'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Circle,
  Container,
  Database,
  Eye,
  EyeOff,
  FolderGit2,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Star,
  XCircle,
} from 'lucide-react'
import {
  getInstantiation,
  getProjectGroup,
  instantiateTemplate,
  retryInstantiation,
} from '@/api/client/sdk.gen'
import { getProjectGroupOptions } from '@/api/client/@tanstack/react-query.gen'
import { invalidateProjectLists } from '@/lib/project-list-cache'
import type {
  ExternalServiceInfo,
  InstantiateTemplateRequest,
  InstantiationResponse,
  ProjectGroupResponse,
  ServiceTypeRoute,
  TemplateResponse,
} from '@/api/client'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { ServiceLogo } from '@/components/ui/service-logo'
import { DeployTargetSelector } from '@/components/project/DeployTargetSelector'
import { TemplateImage } from '@/components/templates/TemplateImage'
import { ServicePresetIcon } from '@/components/project-groups/ServicePresetIcon'
import {
  useInvalidateGroups,
  useProjectGroups,
} from '@/components/project-groups/useProjectGroups'
import { useTargetGroup } from '@/components/project-groups/useJoinGroupAfterCreate'
import {
  followInstantiation,
  InstantiationPollError,
} from '@/components/project-groups/follow-instantiation'
import { useI18n } from '@/i18n'
import { useAllServices } from '@/hooks/useAllServices'
import { useNodeCapability } from '@/hooks/useNodeCapability'
import { useSettings } from '@/hooks/useSettings'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import {
  canAddWorkerNode,
  canManageSshServers,
  SSH_SERVERS_URL,
  sshServersCount,
  WORKER_NODES_URL,
} from '@/lib/worker-nodes'
import { hasAnySshUnsupportedPreset } from '@/lib/ssh-deploy-support'
import { ADD_SERVICE_TYPES } from '@/lib/addServiceTypes'
import { normalizeTemplateServiceType } from '@/lib/template-service-requirements'
import { groupHref, serviceCount } from '@/lib/terminology'
import { cn } from '@/lib/utils'
import { extractProblemDetails, getErrorMessage } from '@/utils/errorHandling'
import {
  generatorDependsOnRepoName,
  resolveDeploymentUrlBase,
  type DeploymentUrlBase,
} from './envVarGenerators'
import {
  buildInstantiateRequest,
  compatibleDatabases,
  currentStepIndex,
  defaultServiceName,
  defaultServiceNames,
  failedStep,
  generatedValue,
  initialVariables,
  missingVariableIndexes,
  serviceSourceLabel,
  slugifyProjectName,
  validateMultiServiceForm,
  variableDeclarations,
  variableKey,
  type MultiServiceFormState,
  type VariableDeclaration,
} from './multi-service-template'

interface MultiServiceTemplateConfiguratorProps {
  template: TemplateResponse
  onCancel?: () => void
  onSuccess?: () => void
  className?: string
}

const formShape = z.object({
  target: z.enum(['new_project', 'existing_project']),
  projectName: z.string(),
  groupId: z.number().nullable(),
  serviceNames: z.array(
    z.object({ templateService: z.string(), name: z.string() })
  ),
  variables: z.array(
    z.object({
      service: z.string().nullable(),
      name: z.string(),
      value: z.string(),
      isSecret: z.boolean(),
    })
  ),
  databases: z.array(
    z.object({
      type: z.string(),
      mode: z.enum(['create', 'existing']),
      serviceId: z.number().nullable(),
    })
  ),
})

const SERVICE_LOGO_TYPES: readonly ServiceTypeRoute[] = [
  'mariadb',
  'mongodb',
  'postgres',
  'redis',
  's3',
  'kv',
  'blob',
  'rustfs',
  'minio',
]

function logoType(databaseType: string): ServiceTypeRoute | null {
  const normalized = normalizeTemplateServiceType(databaseType)
  return (
    SERVICE_LOGO_TYPES.find((candidate) => candidate === normalized) ?? null
  )
}

function databaseLabel(databaseType: string): string {
  const normalized = normalizeTemplateServiceType(databaseType)
  return (
    ADD_SERVICE_TYPES.find((type) => type.id === normalized)?.name ??
    databaseType
  )
}

/** HTTP status of a thrown Problem Details error, when there is one. */
function problemStatus(error: unknown): number | undefined {
  const status = extractProblemDetails(error)?.status
  return typeof status === 'number' ? status : undefined
}

function extractServerErrorDetail(error: unknown): string | null {
  const problem = extractProblemDetails(error)
  if (problem) {
    const detail = problem.detail?.trim() || problem.title?.trim()
    return detail || null
  }
  if (
    error &&
    typeof error === 'object' &&
    'message' in error &&
    typeof (error as { message: unknown }).message === 'string'
  ) {
    const message = (error as { message: string }).message.trim()
    return message || null
  }
  return null
}

function collectClientErrorPaths(
  errorObj: unknown,
  prefix = ''
): Path<MultiServiceFormState>[] {
  if (!errorObj || typeof errorObj !== 'object') return []
  if (Array.isArray(errorObj)) {
    const paths: Path<MultiServiceFormState>[] = []
    errorObj.forEach((item, index) => {
      if (!item) return
      const next = prefix ? `${prefix}.${index}` : String(index)
      paths.push(...collectClientErrorPaths(item, next))
    })
    return paths
  }
  const record = errorObj as Record<string, unknown>
  if (typeof record.type === 'string') {
    if (
      prefix &&
      record.type !== 'server' &&
      record.type !== 'manual' &&
      record.type !== 'root'
    ) {
      return [prefix as Path<MultiServiceFormState>]
    }
    return []
  }
  const paths: Path<MultiServiceFormState>[] = []
  for (const [key, value] of Object.entries(record)) {
    if (key === 'root' || key === 'ref' || !value) continue
    const next = prefix ? `${prefix}.${key}` : key
    paths.push(...collectClientErrorPaths(value, next))
  }
  return paths
}

type SubmitErrorState =
  { kind: 'server'; detail: string } | { kind: 'submitFailed' }

type LostProgressError =
  { kind: 'server'; detail: string } | { kind: 'pollFailed'; id: number }

type Progress =
  | { phase: 'following' }
  | { phase: 'opening' }
  | { phase: 'stopped' }
  | { phase: 'timed_out' }
  | { phase: 'lost'; error: LostProgressError }

/**
 * Creates a template with several services in one server-side operation
 * (`POST /templates/{slug}/instantiate`), then follows it step by step.
 */
export function MultiServiceTemplateConfigurator({
  template,
  onCancel,
  onSuccess,
  className,
}: MultiServiceTemplateConfiguratorProps) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const invalidateGroups = useInvalidateGroups()
  const { groupId: urlGroupId, group: urlGroup } = useTargetGroup()
  const groupsQuery = useProjectGroups()
  const servicesQuery = useAllServices()
  const { data: platformSettings } = useSettings()
  const { data: nodeCapability } = useNodeCapability()
  const [targetSshServerId, setTargetSshServerId] = useState<number | null>(
    null
  )
  const sshCount = sshServersCount(nodeCapability)
  const canManageNodes = canAddWorkerNode(nodeCapability)
  const canManageSsh = canManageSshServers(nodeCapability)
  const sshUnsupportedReason = useMemo(
    () =>
      hasAnySshUnsupportedPreset(
        template.service_definitions.map((service) => service.preset)
      )
        ? t('deployTarget.sshUnsupportedPreset')
        : null,
    [template.service_definitions, t]
  )
  if (sshUnsupportedReason && targetSshServerId !== null) {
    setTargetSshServerId(null)
  }
  const effectiveTargetSshServerId = sshUnsupportedReason
    ? null
    : targetSshServerId
  const requiresSourceBuild = useMemo(
    () =>
      template.service_definitions.some((service) => !service.image?.trim()),
    [template.service_definitions]
  )
  const needsWorkerForSourceBuild =
    nodeCapability?.schedulable === false && requiresSourceBuild
  const noTargetSelected =
    nodeCapability?.schedulable === false &&
    !requiresSourceBuild &&
    effectiveTargetSshServerId == null
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()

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
  const baseKey = `${deploymentUrlBase.scheme}://${deploymentUrlBase.host}:${deploymentUrlBase.port ?? ''}`

  const declarations = useMemo(() => variableDeclarations(template), [template])

  const schema = useMemo(
    () =>
      formShape.superRefine((value, ctx) => {
        for (const issue of validateMultiServiceForm(template, value, t)) {
          ctx.addIssue({
            code: 'custom',
            path: issue.path,
            message: issue.message,
          })
        }
      }),
    [template, t]
  )

  const resolver = useMemo(() => zodResolver(schema), [schema])

  // Defaults are computed once; later changes (project slug, platform
  // settings) are applied by the effects below to untouched values only.
  const [defaults] = useState(() => {
    const projectSlug =
      urlGroupId === null ? slugifyProjectName(template.name) : ''
    const serviceNames = defaultServiceNames(template, projectSlug)
    const variables = initialVariables(
      template,
      serviceNames,
      deploymentUrlBase
    )
    const values: MultiServiceFormState = {
      target: urlGroupId === null ? 'new_project' : 'existing_project',
      projectName: template.name,
      groupId: urlGroupId,
      serviceNames,
      variables,
      databases: template.databases.map((type) => ({
        type,
        mode: 'create' as const,
        serviceId: null,
      })),
    }
    return values
  })

  const form = useForm<MultiServiceFormState>({
    resolver,
    mode: 'onSubmit',
    defaultValues: defaults,
  })

  const errorsRef = useRef(form.formState.errors)
  useEffect(() => {
    errorsRef.current = form.formState.errors
  })
  const previousLocaleRef = useRef(locale)
  useEffect(() => {
    if (previousLocaleRef.current === locale) return
    previousLocaleRef.current = locale
    const clientErrorFields = collectClientErrorPaths(errorsRef.current)
    if (clientErrorFields.length > 0) {
      void form.trigger(clientErrorFields)
    }
  }, [locale, form])

  // Values we wrote ourselves, so a value the user typed is never replaced.
  const autoServiceNames = useRef<Record<string, string>>(
    Object.fromEntries(
      defaults.serviceNames.map((field) => [field.templateService, field.name])
    )
  )
  const autoVariables = useRef<Record<string, string>>(
    Object.fromEntries(
      defaults.variables
        .map((variable, index) => [variable, declarations[index]] as const)
        .filter(
          ([variable, declaration]) =>
            variable.value && !declaration.spec.default
        )
        .map(([variable]) => [
          variableKey(variable.service, variable.name),
          variable.value,
        ])
    )
  )

  const target = useWatch({ control: form.control, name: 'target' })
  const projectName = useWatch({ control: form.control, name: 'projectName' })
  const groupId = useWatch({ control: form.control, name: 'groupId' })
  const serviceNames = useWatch({ control: form.control, name: 'serviceNames' })
  const variables = useWatch({ control: form.control, name: 'variables' })
  const databases = useWatch({ control: form.control, name: 'databases' })
  const needsWorkerForManagedDatabase =
    nodeCapability?.schedulable === false &&
    (databases ?? []).some((database) => database.mode === 'create')
  const deploymentBlocked =
    needsWorkerForSourceBuild ||
    needsWorkerForManagedDatabase ||
    noTargetSelected

  const groups = groupsQuery.groups
  const selectableGroups = useMemo(() => {
    if (!urlGroup || groups.some((group) => group.id === urlGroup.id)) {
      return groups
    }
    return [urlGroup, ...groups]
  }, [groups, urlGroup])
  const selectedGroup: ProjectGroupResponse | null =
    selectableGroups.find((group) => group.id === groupId) ?? null

  const projectSlug =
    target === 'new_project'
      ? slugifyProjectName(projectName ?? '')
      : (selectedGroup?.slug ?? '')

  // Service names follow the project's slug until the user edits them.
  useEffect(() => {
    if (!projectSlug) return
    const current = form.getValues('serviceNames')
    current.forEach((field, index) => {
      const lastAuto = autoServiceNames.current[field.templateService]
      if (field.name !== '' && field.name !== lastAuto) return
      const next = defaultServiceName(projectSlug, field.templateService)
      if (next === field.name) return
      form.setValue(`serviceNames.${index}.name`, next, {
        shouldValidate: form.formState.isSubmitted,
      })
      autoServiceNames.current[field.templateService] = next
    })
  }, [projectSlug, form])

  // URL variables follow the service names and the platform's domain.
  const serviceNamesKey = (serviceNames ?? []).map((f) => f.name).join('\u0000')
  useEffect(() => {
    const names = form.getValues('serviceNames')
    const current = form.getValues('variables')
    current.forEach((variable, index) => {
      const declaration = declarations[index]
      if (!declaration) return
      if (!generatorDependsOnRepoName(declaration.spec.default_generator))
        return
      if (declaration.spec.default) return
      const key = variableKey(variable.service, variable.name)
      const lastAuto = autoVariables.current[key]
      if (variable.value !== '' && variable.value !== lastAuto) return
      const next = generatedValue(
        template,
        declaration,
        names,
        deploymentUrlBase
      )
      if (!next || next === variable.value) return
      form.setValue(`variables.${index}.value`, next, {
        shouldValidate: form.formState.isSubmitted,
      })
      autoVariables.current[key] = next
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceNamesKey, baseKey])

  const [showSecrets, setShowSecrets] = useState<Record<number, boolean>>({})
  const [submitError, setSubmitError] = useState<SubmitErrorState | null>(null)
  const [run, setRun] = useState<InstantiationResponse | null>(null)
  const [progress, setProgress] = useState<Progress>({ phase: 'following' })

  // One key per submit attempt: a double click or a resend after a lost
  // response returns the same instantiation instead of creating it twice.
  const idempotencyKey = useRef<string | null>(null)

  const following = useRef<AbortController | null>(null)
  useEffect(() => () => following.current?.abort(), [])

  const runGroupId = run?.group_id ?? null
  const runGroupQuery = useQuery({
    ...getProjectGroupOptions({ path: { group_id: runGroupId ?? 0 } }),
    enabled: runGroupId !== null,
    retry: false,
  })
  const runGroup = runGroupQuery.data ?? null

  const invalidateAll = useCallback(async () => {
    await Promise.all([
      invalidateGroups(),
      invalidateProjectLists(queryClient),
      queryClient.invalidateQueries({ queryKey: ['external-services'] }),
    ])
  }, [invalidateGroups, queryClient])

  /** Where the created services are: the project, else the first service. */
  const destinationOf = useCallback(
    async (instantiation: InstantiationResponse): Promise<string> => {
      const firstService = instantiation.services.find(
        (service) => service.project_id != null
      )
      const fallback = firstService
        ? `/projects/${firstService.slug}`
        : '/projects'
      if (instantiation.group_id == null) return fallback
      try {
        const { data } = await getProjectGroup({
          path: { group_id: instantiation.group_id },
          throwOnError: true,
        })
        return groupHref(data.slug)
      } catch {
        return fallback
      }
    },
    []
  )

  const follow = useCallback(
    async (id: number) => {
      following.current?.abort()
      const controller = new AbortController()
      following.current = controller
      setProgress({ phase: 'following' })
      try {
        const outcome = await followInstantiation(id, {
          signal: controller.signal,
          t,
          fetchInstantiation: async (instantiationId, signal) =>
            (
              await getInstantiation({
                path: { id: instantiationId },
                signal,
                throwOnError: true,
              })
            ).data,
          onUpdate: setRun,
        })
        if (outcome.kind === 'aborted') return
        await invalidateAll()
        if (outcome.kind === 'timed_out') {
          if (outcome.instantiation) setRun(outcome.instantiation)
          setProgress({ phase: 'timed_out' })
          return
        }
        const result = outcome.instantiation
        setRun(result)
        if (result.status !== 'succeeded') {
          setProgress({ phase: 'stopped' })
          return
        }
        setProgress({ phase: 'opening' })
        toast.success(
          t('multiTemplate.toast.ready', {
            name: template.name,
            services: serviceCount(result.services.length, t, locale),
          })
        )
        onSuccess?.()
        navigate(await destinationOf(result))
      } catch (error) {
        if (controller.signal.aborted) return
        if (error instanceof InstantiationPollError) {
          setProgress({
            phase: 'lost',
            error: { kind: 'pollFailed', id: error.instantiationId },
          })
          return
        }
        const detail = extractServerErrorDetail(error)
        setProgress({
          phase: 'lost',
          error: detail
            ? { kind: 'server', detail }
            : { kind: 'pollFailed', id },
        })
      }
    },
    [
      destinationOf,
      invalidateAll,
      locale,
      navigate,
      onSuccess,
      t,
      template.name,
    ]
  )

  const instantiate = useMutation({
    mutationFn: async (body: InstantiateTemplateRequest) =>
      (
        await instantiateTemplate({
          path: { slug: template.slug },
          body,
          throwOnError: true,
        })
      ).data,
    onSuccess: (data) => {
      setSubmitError(null)
      setRun(data)
      void follow(data.id)
    },
    onError: (error, body) => {
      // ADR 045: a reserved slug needs a recently verified session; the
      // same body (and key) is sent again once the admin re-verifies.
      if (handleSensitiveActionError(error, () => instantiate.mutate(body))) {
        return
      }
      // A definite rejection stored nothing, so the next attempt can use a
      // fresh key. A conflict (the key is taken) or a lost response keeps it.
      const status = problemStatus(error)
      if (
        status !== undefined &&
        status >= 400 &&
        status < 500 &&
        status !== 409
      ) {
        idempotencyKey.current = null
      }
      const detail = extractServerErrorDetail(error)
      setSubmitError(
        detail ? { kind: 'server', detail } : { kind: 'submitFailed' }
      )
    },
  })

  const retry = useMutation({
    mutationFn: async (id: number) =>
      (await retryInstantiation({ path: { id }, throwOnError: true })).data,
    onSuccess: (data) => {
      setRun(data)
      void follow(data.id)
    },
    onError: (error, id) => {
      if (handleSensitiveActionError(error, () => retry.mutate(id))) return
      toast.error(
        getErrorMessage(error, t('multiTemplate.toast.retryFailed', { id }), t)
      )
    },
  })

  const handleSubmit = (values: MultiServiceFormState) => {
    if (sshUnsupportedReason && targetSshServerId !== null) {
      toast.error(sshUnsupportedReason)
      return
    }
    if (needsWorkerForSourceBuild) {
      toast.error(t('multiTemplate.sourceBuildWorkerRequired.toastBlocked'))
      return
    }
    if (
      nodeCapability?.schedulable === false &&
      values.databases.some((database) => database.mode === 'create')
    ) {
      toast.error(t('multiTemplate.managedDbWorkerRequired.toastBlocked'))
      return
    }
    if (noTargetSelected) {
      toast.error(t('multiTemplate.noTarget.toastBlocked'))
      return
    }
    if (!idempotencyKey.current) idempotencyKey.current = crypto.randomUUID()
    setSubmitError(null)
    instantiate.mutate(
      buildInstantiateRequest(
        values,
        idempotencyKey.current,
        effectiveTargetSshServerId
      )
    )
  }

  // Built when the form is submitted, not while rendering: `handleSubmit`
  // reads the idempotency-key ref, which must not happen during render.
  const submitForm = (event: React.BaseSyntheticEvent) =>
    form.handleSubmit(handleSubmit, () =>
      toast.error(t('multiTemplate.toast.reviewHighlighted'))
    )(event)

  const keepInBackground = () => {
    following.current?.abort()
    toast.info(
      t('multiTemplate.toast.runningInBackground', { name: template.name })
    )
    navigate(runGroup ? groupHref(runGroup.slug) : '/projects')
  }

  const missingIndexes = useMemo(
    () => missingVariableIndexes(template, variables ?? []),
    [template, variables]
  )

  const header = <TemplateHeader template={template} />

  if (run) {
    return (
      <div className={cn('space-y-6', className)}>
        {verificationDialog}
        {header}
        <InstantiationProgress
          template={template}
          run={run}
          progress={progress}
          group={runGroup}
          retrying={retry.isPending}
          onRetry={() => retry.mutate(run.id)}
          onFollowAgain={() => void follow(run.id)}
          onKeepInBackground={keepInBackground}
        />
      </div>
    )
  }

  const sectionFor = (service: string | null) =>
    declarations
      .map((declaration, index) => ({ declaration, index }))
      .filter(({ declaration }) => declaration.service === service)

  return (
    <div className={cn('space-y-6', className)}>
      {verificationDialog}
      {header}

      <Form {...form}>
        <form onSubmit={submitForm} className="space-y-6">
          {/* Target project */}
          <Card>
            <CardHeader>
              <CardTitle>{t('multiTemplate.project.title')}</CardTitle>
              <CardDescription>
                {t('multiTemplate.project.description', {
                  services: serviceCount(
                    template.service_definitions.length,
                    t,
                    locale
                  ),
                })}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="target"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <RadioGroup
                        value={field.value}
                        onValueChange={(value) => field.onChange(value)}
                        className="grid grid-cols-1 gap-3 md:grid-cols-2"
                      >
                        <TargetCard
                          id="target-new"
                          value="new_project"
                          checked={field.value === 'new_project'}
                          icon={<Plus className="h-4 w-4" />}
                          title={t('multiTemplate.project.newTitle')}
                          description={t(
                            'multiTemplate.project.newDescription'
                          )}
                        />
                        <TargetCard
                          id="target-existing"
                          value="existing_project"
                          checked={field.value === 'existing_project'}
                          icon={<FolderGit2 className="h-4 w-4" />}
                          title={t('multiTemplate.project.existingTitle')}
                          description={t(
                            'multiTemplate.project.existingDescription'
                          )}
                        />
                      </RadioGroup>
                    </FormControl>
                  </FormItem>
                )}
              />

              {target === 'new_project' ? (
                <FormField
                  control={form.control}
                  name="projectName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('multiTemplate.project.nameLabel')}
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder={t(
                            'multiTemplate.project.namePlaceholder'
                          )}
                        />
                      </FormControl>
                      {projectSlug && (
                        <FormDescription>
                          {t('multiTemplate.project.addressLabel')}{' '}
                          <code className="rounded bg-muted px-1 py-0.5 text-xs">
                            {groupHref(projectSlug)}
                          </code>
                        </FormDescription>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : (
                <FormField
                  control={form.control}
                  name="groupId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('multiTemplate.project.chooseLabel')}
                      </FormLabel>
                      <GroupPicker
                        groups={selectableGroups}
                        isLoading={groupsQuery.isLoading}
                        isError={groupsQuery.isError}
                        error={groupsQuery.error}
                        onRetry={() => void groupsQuery.refetch()}
                        value={field.value}
                        onChange={field.onChange}
                        onCreateNew={() =>
                          form.setValue('target', 'new_project')
                        }
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </CardContent>
          </Card>

          {/* Services preview */}
          <Card>
            <CardHeader>
              <CardTitle>{t('multiTemplate.services.title')}</CardTitle>
              <CardDescription>
                {template.service_definitions.some((service) => !service.image)
                  ? template.git?.url
                    ? t('multiTemplate.services.descriptionSourceWithUrl', {
                        url: template.git.url,
                      })
                    : t('multiTemplate.services.descriptionSource')
                  : t('multiTemplate.services.descriptionPrebuilt')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {template.service_definitions.map((service, index) => (
                  <div
                    key={service.name}
                    className="space-y-3 rounded-lg border p-4"
                  >
                    <div className="flex items-start gap-3">
                      <ServicePresetIcon
                        preset={service.preset}
                        className="size-8"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium">
                            {service.name}
                          </span>
                          {service.exposed_port != null && (
                            <Badge variant="outline" className="text-xs">
                              {t('multiTemplate.services.port', {
                                port: service.exposed_port,
                              })}
                            </Badge>
                          )}
                        </div>
                        <p className="flex items-center gap-1.5 break-all text-xs text-muted-foreground">
                          {service.image ? (
                            <Container className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <FolderGit2 className="h-3.5 w-3.5 shrink-0" />
                          )}
                          {serviceSourceLabel(service, t)}
                        </p>
                        {service.databases.length > 0 && (
                          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Database className="h-3.5 w-3.5 shrink-0" />
                            {t('multiTemplate.services.usesDatabases', {
                              databases: service.databases
                                .map(databaseLabel)
                                .join(', '),
                            })}
                          </p>
                        )}
                      </div>
                    </div>
                    <FormField
                      control={form.control}
                      name={`serviceNames.${index}.name`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs">
                            {t('multiTemplate.services.nameLabel')}
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              className="font-mono text-sm"
                              autoCapitalize="none"
                              autoCorrect="off"
                              spellCheck={false}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                ))}
              </div>

              {template.routes.length > 0 && (
                <div className="space-y-2 rounded-lg border bg-muted/30 p-4">
                  <p className="text-sm font-medium">
                    {t('multiTemplate.routes.title')}
                  </p>
                  <ul className="space-y-1.5">
                    {template.routes.map((route) => (
                      <li
                        key={`${route.source}:${route.prefix}`}
                        className="flex flex-wrap items-center gap-2 text-sm"
                      >
                        <code className="rounded bg-background px-1.5 py-0.5 text-xs">
                          {route.prefix}
                        </code>
                        <span className="text-xs text-muted-foreground">
                          {t('multiTemplate.routes.onSource', {
                            source: route.source,
                          })}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="font-medium">{route.target}</span>
                        {route.strip_prefix && (
                          <span className="text-xs text-muted-foreground">
                            {t('multiTemplate.routes.prefixRemoved')}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Databases */}
          {databases.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>{t('multiTemplate.databases.title')}</CardTitle>
                <CardDescription>
                  {t('multiTemplate.databases.description')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {databases.map((database, index) => (
                  <DatabaseChoiceField
                    key={database.type}
                    index={index}
                    databaseType={database.type}
                    usedBy={template.service_definitions
                      .filter((service) =>
                        service.databases.some(
                          (type) =>
                            normalizeTemplateServiceType(type) ===
                            normalizeTemplateServiceType(database.type)
                        )
                      )
                      .map((service) => service.name)}
                    form={form}
                    services={servicesQuery.data ?? []}
                    isLoading={servicesQuery.isPending}
                    isError={servicesQuery.isError}
                    onRetry={() => void servicesQuery.refetch()}
                  />
                ))}
              </CardContent>
            </Card>
          )}

          {/* Variables */}
          {declarations.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>{t('multiTemplate.variables.title')}</CardTitle>
                <CardDescription>
                  {t('multiTemplate.variables.description')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {template.service_definitions.map((service) => {
                  const rows = sectionFor(service.name)
                  if (rows.length === 0) return null
                  return (
                    <VariableSection
                      key={service.name}
                      title={service.name}
                      icon={
                        <ServicePresetIcon
                          preset={service.preset}
                          className="size-5"
                        />
                      }
                      rows={rows}
                      form={form}
                      template={template}
                      deploymentUrlBase={deploymentUrlBase}
                      showSecrets={showSecrets}
                      onToggleSecret={(index) =>
                        setShowSecrets((prev) => ({
                          ...prev,
                          [index]: !prev[index],
                        }))
                      }
                      onGenerated={(key, value) => {
                        autoVariables.current[key] = value
                      }}
                    />
                  )
                })}
                {sectionFor(null).length > 0 && (
                  <VariableSection
                    title={t('multiTemplate.variables.sharedTitle')}
                    description={t('multiTemplate.variables.sharedDescription')}
                    icon={<Link2 className="h-4 w-4 text-muted-foreground" />}
                    rows={sectionFor(null)}
                    form={form}
                    template={template}
                    deploymentUrlBase={deploymentUrlBase}
                    showSecrets={showSecrets}
                    onToggleSecret={(index) =>
                      setShowSecrets((prev) => ({
                        ...prev,
                        [index]: !prev[index],
                      }))
                    }
                    onGenerated={(key, value) => {
                      autoVariables.current[key] = value
                    }}
                  />
                )}
              </CardContent>
            </Card>
          )}

          {submitError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>
                {t('multiTemplate.error.notCreatedTitle')}
              </AlertTitle>
              <AlertDescription>
                {submitError.kind === 'server'
                  ? submitError.detail
                  : t('multiTemplate.error.createFailed')}
              </AlertDescription>
            </Alert>
          )}

          {missingIndexes.length > 0 && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {t('multiTemplate.error.missingRequiredValues', {
                  values: missingIndexes
                    .map((index) => {
                      const variable = (variables ?? [])[index]
                      return variable.service
                        ? `${variable.name} (${variable.service})`
                        : variable.name
                    })
                    .join(', '),
                })}
              </AlertDescription>
            </Alert>
          )}

          <DeployTargetSelector
            value={effectiveTargetSshServerId}
            onChange={setTargetSshServerId}
            disabled={instantiate.isPending}
            unsupportedReason={sshUnsupportedReason}
          />

          {needsWorkerForSourceBuild && (
            <Alert variant="warning">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>
                {t('multiTemplate.sourceBuildWorkerRequired.title')}
              </AlertTitle>
              <AlertDescription className="space-y-3">
                <p>{t('multiTemplate.sourceBuildWorkerRequired.body')}</p>
                {template.databases.length > 0 && (
                  <p>{t('multiTemplate.noTarget.managedDbNote')}</p>
                )}
                {canManageNodes ? (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button asChild size="sm">
                      <Link to={WORKER_NODES_URL}>
                        {t('multiTemplate.noTarget.addWorkerNode')}
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <p className="font-medium">{t('workerBanner.askAdmin')}</p>
                )}
              </AlertDescription>
            </Alert>
          )}

          {needsWorkerForManagedDatabase && !needsWorkerForSourceBuild && (
            <Alert variant="warning">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>
                {t('multiTemplate.managedDbWorkerRequired.title')}
              </AlertTitle>
              <AlertDescription className="space-y-3">
                <p>{t('multiTemplate.managedDbWorkerRequired.body')}</p>
                {canManageNodes ? (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button asChild size="sm">
                      <Link to={WORKER_NODES_URL}>
                        {t('multiTemplate.noTarget.addWorkerNode')}
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <p className="font-medium">{t('workerBanner.askAdmin')}</p>
                )}
              </AlertDescription>
            </Alert>
          )}

          {noTargetSelected &&
            !needsWorkerForSourceBuild &&
            !needsWorkerForManagedDatabase && (
            <Alert variant="warning">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>{t('multiTemplate.noTarget.title')}</AlertTitle>
              <AlertDescription className="space-y-3">
                <p>
                  {sshCount > 0
                    ? t('multiTemplate.noTarget.selectSshBody')
                    : t('multiTemplate.noTarget.noTargetsBody')}
                </p>
                {template.databases.length > 0 && (
                  <p>{t('multiTemplate.noTarget.managedDbNote')}</p>
                )}
                {canManageSsh || canManageNodes ? (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    {canManageSsh && (
                      <Button asChild size="sm">
                        <Link to={SSH_SERVERS_URL}>
                          {t('multiTemplate.noTarget.addSshServer')}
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
                          {t('multiTemplate.noTarget.addWorkerNode')}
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
            {target === 'existing_project' && selectedGroup && (
              <p className="text-sm text-muted-foreground sm:mr-auto">
                {t('multiTemplate.footer.willBeAddedTo', {
                  group: selectedGroup.name,
                })}
              </p>
            )}
            {onCancel && (
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={instantiate.isPending}
              >
                {t('multiTemplate.actions.cancel')}
              </Button>
            )}
            <Button
              type="submit"
              disabled={
                instantiate.isPending ||
                missingIndexes.length > 0 ||
                deploymentBlocked
              }
            >
              {instantiate.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-2 h-4 w-4" />
              )}
              {t('multiTemplate.actions.createServices', {
                services: serviceCount(
                  template.service_definitions.length,
                  t,
                  locale
                ),
              })}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  )
}

function TemplateHeader({ template }: { template: TemplateResponse }) {
  const { t, locale } = useI18n()
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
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
              <CardTitle className="flex items-center gap-2 text-lg">
                {template.name}
                {template.is_featured && (
                  <Star className="h-4 w-4 fill-yellow-500 text-yellow-500" />
                )}
              </CardTitle>
              <CardDescription>{template.description}</CardDescription>
            </div>
          </div>
          <Badge variant="secondary" className="self-start">
            {serviceCount(template.service_definitions.length, t, locale)}
          </Badge>
        </div>
      </CardHeader>
      {(template.tags.length > 0 || template.features.length > 0) && (
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {template.tags.map((tag) => (
              <Badge key={tag} variant="outline" className="text-xs">
                {tag}
              </Badge>
            ))}
          </div>
          {template.features.length > 0 && (
            <div className="mt-3 text-sm text-muted-foreground">
              <strong className="text-foreground">
                {t('multiTemplate.header.features')}
              </strong>{' '}
              {template.features.join(' · ')}
            </div>
          )}
        </CardContent>
      )}
    </Card>
  )
}

function TargetCard({
  id,
  value,
  checked,
  icon,
  title,
  description,
}: {
  id: string
  value: string
  checked: boolean
  icon: React.ReactNode
  title: string
  description: string
}) {
  return (
    <Label
      htmlFor={id}
      className={cn(
        'flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors hover:bg-accent/50',
        checked && 'border-primary bg-accent/50'
      )}
    >
      <RadioGroupItem id={id} value={value} className="mt-0.5" />
      <span className="mt-0.5 text-muted-foreground">{icon}</span>
      <span className="space-y-1">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs font-normal text-muted-foreground">
          {description}
        </span>
      </span>
    </Label>
  )
}

function GroupPicker({
  groups,
  isLoading,
  isError,
  error,
  onRetry,
  value,
  onChange,
  onCreateNew,
}: {
  groups: ProjectGroupResponse[]
  isLoading: boolean
  isError: boolean
  error: unknown
  onRetry: () => void
  value: number | null
  onChange: (id: number) => void
  onCreateNew: () => void
}) {
  const { t, locale } = useI18n()
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    )
  }
  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
          <span>
            {getErrorMessage(
              error,
              t('multiTemplate.groupPicker.loadFailed'),
              t
            )}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw className="mr-2 h-4 w-4" />
            {t('multiTemplate.actions.retry')}
          </Button>
        </AlertDescription>
      </Alert>
    )
  }
  if (groups.length === 0) {
    return (
      <div className="flex flex-col gap-3 rounded-lg border border-dashed p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
        <span className="text-muted-foreground">
          {t('multiTemplate.groupPicker.empty')}
        </span>
        <Button type="button" variant="outline" size="sm" onClick={onCreateNew}>
          <Plus className="mr-2 h-4 w-4" />
          {t('multiTemplate.groupPicker.createNew')}
        </Button>
      </div>
    )
  }
  return (
    <RadioGroup
      value={value === null ? '' : String(value)}
      onValueChange={(next) => onChange(Number(next))}
      className="grid max-h-80 grid-cols-1 gap-2 overflow-y-auto md:grid-cols-2"
    >
      {groups.map((group) => {
        const id = `target-group-${group.id}`
        const checked = value === group.id
        return (
          <Label
            key={group.id}
            htmlFor={id}
            className={cn(
              'flex cursor-pointer items-center gap-3 rounded-md border p-3 transition-colors hover:bg-accent/50',
              checked && 'border-primary bg-accent/50'
            )}
          >
            <RadioGroupItem id={id} value={String(group.id)} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">
                {group.name}
              </span>
              <span className="block text-xs font-normal text-muted-foreground">
                {serviceCount(group.projects.length, t, locale)}
              </span>
            </span>
          </Label>
        )
      })}
    </RadioGroup>
  )
}

type MultiServiceForm = UseFormReturn<MultiServiceFormState>

function DatabaseChoiceField({
  index,
  databaseType,
  usedBy,
  form,
  services,
  isLoading,
  isError,
  onRetry,
}: {
  index: number
  databaseType: string
  usedBy: string[]
  form: MultiServiceForm
  services: ExternalServiceInfo[]
  isLoading: boolean
  isError: boolean
  onRetry: () => void
}) {
  const { t } = useI18n()
  const mode = useWatch({
    control: form.control,
    name: `databases.${index}.mode`,
  })
  const label = databaseLabel(databaseType)
  const logo = logoType(databaseType)
  const compatible = compatibleDatabases(databaseType, services)

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center gap-2">
        {logo ? (
          <ServiceLogo service={logo} className="h-6 w-6" />
        ) : (
          <Database className="h-6 w-6 text-muted-foreground" />
        )}
        <span className="text-sm font-medium">{label}</span>
        {usedBy.length > 0 && (
          <span className="text-xs text-muted-foreground">
            {t('multiTemplate.databases.usedBy', {
              services: usedBy.join(', '),
            })}
          </span>
        )}
      </div>
      <FormField
        control={form.control}
        name={`databases.${index}.mode`}
        render={({ field }) => (
          <FormItem>
            <FormControl>
              <RadioGroup
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value)
                  if (value === 'create') {
                    form.setValue(`databases.${index}.serviceId`, null)
                  }
                }}
                className="grid grid-cols-1 gap-2 md:grid-cols-2"
              >
                <TargetCard
                  id={`database-${index}-create`}
                  value="create"
                  checked={field.value === 'create'}
                  icon={<Plus className="h-4 w-4" />}
                  title={t('multiTemplate.databases.createTitle', { label })}
                  description={t('multiTemplate.databases.createDescription')}
                />
                <TargetCard
                  id={`database-${index}-existing`}
                  value="existing"
                  checked={field.value === 'existing'}
                  icon={<Link2 className="h-4 w-4" />}
                  title={t('multiTemplate.databases.existingTitle')}
                  description={t(
                    'multiTemplate.databases.existingDescription',
                    {
                      label,
                    }
                  )}
                />
              </RadioGroup>
            </FormControl>
          </FormItem>
        )}
      />
      {mode === 'existing' && (
        <FormField
          control={form.control}
          name={`databases.${index}.serviceId`}
          render={({ field }) => (
            <FormItem>
              {isLoading ? (
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : isError ? (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                    <span>{t('multiTemplate.databases.loadFailed')}</span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={onRetry}
                    >
                      <RefreshCw className="mr-2 h-4 w-4" />
                      {t('multiTemplate.actions.retry')}
                    </Button>
                  </AlertDescription>
                </Alert>
              ) : compatible.length === 0 ? (
                <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
                  {t('multiTemplate.databases.empty', { label })}
                </p>
              ) : (
                <RadioGroup
                  value={field.value === null ? '' : String(field.value)}
                  onValueChange={(next) => field.onChange(Number(next))}
                  className="grid grid-cols-1 gap-2 md:grid-cols-2"
                >
                  {compatible.map((service) => {
                    const id = `database-${index}-service-${service.id}`
                    const checked = field.value === service.id
                    return (
                      <Label
                        key={service.id}
                        htmlFor={id}
                        className={cn(
                          'flex cursor-pointer items-center gap-3 rounded-md border p-3 transition-colors hover:bg-accent/50',
                          checked && 'border-primary bg-accent/50'
                        )}
                      >
                        <RadioGroupItem id={id} value={String(service.id)} />
                        <ServiceLogo
                          service={service.service_type}
                          className="h-5 w-5"
                        />
                        <span className="truncate text-sm font-medium">
                          {service.name}
                        </span>
                      </Label>
                    )
                  })}
                </RadioGroup>
              )}
              <FormMessage />
            </FormItem>
          )}
        />
      )}
    </div>
  )
}

function VariableSection({
  title,
  description,
  icon,
  rows,
  form,
  template,
  deploymentUrlBase,
  showSecrets,
  onToggleSecret,
  onGenerated,
}: {
  title: string
  description?: string
  icon: React.ReactNode
  rows: {
    declaration: VariableDeclaration
    index: number
  }[]
  form: MultiServiceForm
  template: TemplateResponse
  deploymentUrlBase: DeploymentUrlBase
  showSecrets: Record<number, boolean>
  onToggleSecret: (index: number) => void
  onGenerated: (key: string, value: string) => void
}) {
  const { t } = useI18n()
  const variables = useWatch({ control: form.control, name: 'variables' })
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          {icon}
          <p className="text-sm font-medium">{title}</p>
        </div>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </div>
      <div className="divide-y divide-border/60 overflow-hidden rounded-lg border border-border/60">
        {rows.map(({ declaration, index }) => {
          const { spec } = declaration
          const isSecret = variables?.[index]?.isSecret ?? false
          const generator = spec.default_generator
          const handleGenerate = () => {
            const value = generatedValue(
              template,
              declaration,
              form.getValues('serviceNames'),
              deploymentUrlBase
            )
            if (!value) {
              toast.error(
                generator === 'app_url'
                  ? t('multiTemplate.variables.enterServiceNameFirst')
                  : t('multiTemplate.variables.generateFailed')
              )
              return
            }
            form.setValue(`variables.${index}.value`, value, {
              shouldValidate: form.formState.isSubmitted,
            })
            onGenerated(variableKey(declaration.service, spec.name), value)
          }
          return (
            <div
              key={variableKey(declaration.service, spec.name)}
              className="grid gap-3 px-4 py-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)_auto] lg:items-start lg:gap-4"
            >
              <div className="min-w-0 space-y-1">
                <p className="break-all font-mono text-sm">
                  {spec.name}
                  {spec.required && (
                    <span
                      className="ml-1 text-muted-foreground"
                      title={t('multiTemplate.variables.required')}
                    >
                      <span aria-hidden="true">*</span>
                      <span className="sr-only">
                        {t('multiTemplate.variables.requiredSrOnly')}
                      </span>
                    </span>
                  )}
                </p>
                {spec.description && (
                  <p className="text-pretty text-xs text-muted-foreground">
                    {spec.description}
                  </p>
                )}
              </div>
              <FormField
                control={form.control}
                name={`variables.${index}.value`}
                render={({ field }) => (
                  <FormItem className="min-w-0 space-y-1.5">
                    <FormLabel className="sr-only">
                      {t('multiTemplate.variables.valueAria', {
                        name: spec.name,
                      })}
                    </FormLabel>
                    <div className="relative">
                      <FormControl>
                        <Input
                          {...field}
                          type={
                            isSecret && !showSecrets[index]
                              ? 'password'
                              : 'text'
                          }
                          placeholder={
                            spec.example ||
                            t('multiTemplate.variables.valuePlaceholder')
                          }
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          className={cn(
                            'font-mono',
                            generator && isSecret && 'pr-20',
                            generator && !isSecret && 'pr-10',
                            !generator && isSecret && 'pr-10'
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
                            isSecret ? 'right-9' : 'right-0'
                          )}
                          onClick={handleGenerate}
                          title={
                            generator === 'app_url'
                              ? t(
                                  'multiTemplate.variables.generateFromServiceName'
                                )
                              : t('multiTemplate.variables.generateRandom')
                          }
                          aria-label={t(
                            'multiTemplate.variables.generateAria',
                            {
                              name: spec.name,
                            }
                          )}
                        >
                          <Sparkles className="h-4 w-4" />
                        </Button>
                      )}
                      {isSecret && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="absolute right-0 top-0 h-full px-3"
                          onClick={() => onToggleSecret(index)}
                          aria-label={
                            showSecrets[index]
                              ? t('multiTemplate.variables.hideSecret')
                              : t('multiTemplate.variables.showSecret')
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
                )}
              />
              <FormField
                control={form.control}
                name={`variables.${index}.isSecret`}
                render={({ field }) => (
                  <FormItem className="flex min-h-10 items-center gap-2 space-y-0 lg:w-24">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(checked) =>
                          field.onChange(checked === true)
                        }
                      />
                    </FormControl>
                    <FormLabel className="text-sm font-normal">
                      {t('multiTemplate.variables.secretLabel')}
                    </FormLabel>
                  </FormItem>
                )}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}

function StepIcon({
  status,
  current,
}: {
  status: InstantiationResponse['steps'][number]['status']
  current: boolean
}) {
  if (status === 'done') {
    return (
      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
    )
  }
  if (status === 'failed') {
    return <XCircle className="h-4 w-4 shrink-0 text-destructive" />
  }
  if (current) {
    return <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
  }
  return <Circle className="h-4 w-4 shrink-0 text-muted-foreground/60" />
}

function InstantiationProgress({
  template,
  run,
  progress,
  group,
  retrying,
  onRetry,
  onFollowAgain,
  onKeepInBackground,
}: {
  template: TemplateResponse
  run: InstantiationResponse
  progress: Progress
  group: ProjectGroupResponse | null
  retrying: boolean
  onRetry: () => void
  onFollowAgain: () => void
  onKeepInBackground: () => void
}) {
  const { t, locale } = useI18n()
  const current = currentStepIndex(run)
  const failed = failedStep(run)
  const stopped =
    progress.phase === 'stopped' &&
    (run.status === 'failed' || run.status === 'interrupted')
  const projectLink = group ? (
    <Button type="button" variant="outline" asChild>
      <Link to={groupHref(group.slug)}>
        {t('multiTemplate.progress.openGroup', { name: group.name })}
      </Link>
    </Button>
  ) : null

  const servicesSummary = serviceCount(run.services.length, t, locale)

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {progress.phase === 'opening'
            ? t('multiTemplate.progress.readyTitle', { name: template.name })
            : stopped
              ? t('multiTemplate.progress.stoppedTitle', {
                  name: template.name,
                })
              : t('multiTemplate.progress.creatingTitle', {
                  name: template.name,
                })}
        </CardTitle>
        <CardDescription>
          {group
            ? t('multiTemplate.progress.subtitleInGroup', {
                id: run.id,
                services: servicesSummary,
                group: group.name,
              })
            : t('multiTemplate.progress.subtitle', {
                id: run.id,
                services: servicesSummary,
              })}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ol className="space-y-2">
          {run.steps.map((step, index) => (
            <li key={step.key} className="space-y-1">
              <div className="flex items-center gap-2 text-sm">
                <StepIcon
                  status={step.status}
                  current={index === current && progress.phase === 'following'}
                />
                <span
                  className={cn(
                    step.status === 'pending' &&
                      index !== current &&
                      'text-muted-foreground'
                  )}
                >
                  {step.label}
                </span>
              </div>
              {step.error && (
                <p className="ml-6 break-words text-xs text-destructive">
                  {step.error}
                </p>
              )}
            </li>
          ))}
        </ol>

        {progress.phase === 'opening' && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t('multiTemplate.progress.opening')}
          </p>
        )}

        {stopped && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>
              {run.status === 'interrupted'
                ? t('multiTemplate.progress.interruptedTitle')
                : failed
                  ? t('multiTemplate.progress.stepFailedTitle', {
                      label: failed.label,
                    })
                  : t('multiTemplate.progress.genericFailedTitle')}
            </AlertTitle>
            <AlertDescription className="space-y-1">
              {run.status !== 'interrupted' && (
                <p>
                  {failed?.error ??
                    run.error ??
                    t('multiTemplate.progress.noErrorReported')}
                </p>
              )}
              <p>
                {group
                  ? t('multiTemplate.progress.retryHintWithGroup')
                  : t('multiTemplate.progress.retryHint')}
              </p>
            </AlertDescription>
          </Alert>
        )}

        {progress.phase === 'timed_out' && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>
              {t('multiTemplate.progress.stillRunningTitle')}
            </AlertTitle>
            <AlertDescription>
              {group
                ? t('multiTemplate.progress.timedOutWithGroup', { id: run.id })
                : t('multiTemplate.progress.timedOutNoGroup', { id: run.id })}
            </AlertDescription>
          </Alert>
        )}

        {progress.phase === 'lost' && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>{t('multiTemplate.progress.lostTitle')}</AlertTitle>
            <AlertDescription>
              {progress.error.kind === 'server'
                ? progress.error.detail
                : t('multiTemplate.error.pollLostTrack', {
                    id: progress.error.id,
                  })}
            </AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {progress.phase === 'following' && (
            <Button
              type="button"
              variant="outline"
              onClick={onKeepInBackground}
            >
              {t('multiTemplate.progress.keepInBackground')}
            </Button>
          )}
          {(stopped ||
            progress.phase === 'timed_out' ||
            progress.phase === 'lost') &&
            (projectLink ?? (
              <Button type="button" variant="outline" asChild>
                <Link to="/projects">
                  {t('multiTemplate.progress.openServices')}
                </Link>
              </Button>
            ))}
          {stopped && (
            <Button type="button" onClick={onRetry} disabled={retrying}>
              {retrying ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="mr-2 h-4 w-4" />
              )}
              {t('multiTemplate.actions.retry')}
            </Button>
          )}
          {(progress.phase === 'timed_out' || progress.phase === 'lost') && (
            <Button type="button" onClick={onFollowAgain}>
              <RefreshCw className="mr-2 h-4 w-4" />
              {t('multiTemplate.progress.checkAgain')}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
