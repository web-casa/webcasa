// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { DeliveryProjectOption } from '@/components/domains/DeliveryProjectOption'
import { createProjectMutation } from '@/api/client/@tanstack/react-query.gen'
import { DeployTargetSelector } from '@/components/project/DeployTargetSelector'
import { invalidateProjectLists } from '@/lib/project-list-cache'
import { deployFromImage, getEnvironments } from '@/api/client'
import type {
  CreatableServiceTypeRoute,
  ExternalServiceInfo,
  SourceType,
} from '@/api/client/types.gen'
import { ImportEnvDialog } from '@/components/ui/import-env-dialog'
import { CreateServiceDialog } from '@/components/storage/CreateServiceDialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { ServiceLogo } from '@/components/ui/service-logo'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { problemDetail } from '@/lib/api-problem'
import { startFirstImageDeploy } from '@/lib/first-image-deploy'
import {
  deploymentsAfterStartPath,
  imageDeployRetryPath,
} from '@/lib/project-deploy-action'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Container,
  Database,
  Eye,
  EyeOff,
  FileArchive,
  Loader2,
  Plus,
  Settings,
  Upload,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch, type FieldPath } from 'react-hook-form'
import { toast } from 'sonner'
import * as z from 'zod/v4'
import {
  formatLocalizedDate,
  translate,
  useI18n,
  type TranslateFn,
  type TranslationKey,
} from '@/i18n'
import {
  ProvidedEnvironmentVariables,
  ProvidedEnvironmentVariableWarning,
} from './ProvidedEnvironmentVariables'
import {
  isNonOverridableProvidedEnvironmentVariable,
  type ProvidedEnvironmentVariableCollision,
} from '@/lib/provided-environment-variables'
import { getAddServiceTypes } from '@/lib/addServiceTypes'
import {
  createProjectEnvironmentVariablesSchema,
  isLikelySecretProjectEnvironmentVariable,
} from '@/lib/project-environment-variables'
import { useJoinGroupAfterCreate } from '@/components/project-groups/useJoinGroupAfterCreate'
import {
  normalizeTemplateServiceType,
  selectCreatedDatabase,
  toggleDatabaseSelection,
} from '@/lib/template-service-requirements'
import { useAllServices } from '@/hooks/useAllServices'

const PROVIDED_VARIABLE_ERROR_TYPE = 'provided_variable_blocked'

const defaultTranslate: TranslateFn = (key, values) =>
  translate('en', key, values)

// Source type options
const SOURCE_TYPE_OPTIONS: {
  id: SourceType
  nameKey: TranslationKey
  descriptionKey: TranslationKey
  icon: React.ComponentType<{ className?: string }>
  recommended?: boolean
}[] = [
  {
    id: 'manual',
    nameKey: 'projectManualConfig.sourceType.manual.name',
    descriptionKey: 'projectManualConfig.sourceType.manual.description',
    icon: Settings,
    recommended: true,
  },
  {
    id: 'docker_image',
    nameKey: 'projectManualConfig.sourceType.dockerImage.name',
    descriptionKey: 'projectManualConfig.sourceType.dockerImage.description',
    icon: Container,
  },
  {
    id: 'static_files',
    nameKey: 'projectManualConfig.sourceType.staticFiles.name',
    descriptionKey: 'projectManualConfig.sourceType.staticFiles.description',
    icon: FileArchive,
  },
]

// Form schema for manual projects
function createManualProjectFormSchema(t: TranslateFn = defaultTranslate) {
  return z.object({
    name: z.string().min(1, t('projectManualConfig.validation.nameRequired')),
    sourceType: z.enum(['manual', 'docker_image', 'static_files'] as const),
    // Docker image specific
    imageUrl: z.string().optional(),
    // Static files specific (will be uploaded after project creation)
    // Common settings
    port: z
      .number({ error: t('projectManualConfig.validation.portInvalid') })
      .int({ error: t('projectManualConfig.validation.portInteger') })
      .min(1, t('projectManualConfig.validation.portRange'))
      .max(65535, t('projectManualConfig.validation.portRange'))
      .optional(),
    environmentVariables: createProjectEnvironmentVariablesSchema(t),
    storageServices: z.array(z.number()),
  })
}

export type ManualProjectFormValues = z.infer<
  ReturnType<typeof createManualProjectFormSchema>
>

interface ManualProjectConfiguratorProps {
  onSubmit?: (data: ManualProjectFormValues) => Promise<void>
  onCancel?: () => void
  defaultValues?: Partial<ManualProjectFormValues>
  className?: string
}

export function ManualProjectConfigurator({
  onSubmit,
  onCancel,
  defaultValues,
  className,
}: ManualProjectConfiguratorProps) {
  const { t, tPlural, locale } = useI18n()
  const addServiceTypes = useMemo(() => getAddServiceTypes(t), [t])
  const resolver = useMemo(
    () => zodResolver(createManualProjectFormSchema(t)),
    [t]
  )
  const queryClient = useQueryClient()
  const [deliveryProvider, setDeliveryProvider] = useState<
    'none' | 'cloudflare' | 'bunny' | undefined
  >(undefined)

  // State management
  const [isSubmitting, setIsSubmitting] = useState(false)
  // Synchronous re-entry guard against fast double-clicks (root cause of
  // users ending up with N duplicate projects from a single intent).
  const isSubmittingRef = useRef(false)
  const [isCreateServiceDialogOpen, setIsCreateServiceDialogOpen] =
    useState(false)
  const [selectedServiceType, setSelectedServiceType] =
    useState<CreatableServiceTypeRoute | null>(null)
  const [showSecrets, setShowSecrets] = useState<{ [key: number]: boolean }>({})
  const [isImportEnvOpen, setIsImportEnvOpen] = useState(false)
  const [providedEnvironmentVariables, setProvidedEnvironmentVariables] =
    useState<ProvidedEnvironmentVariableCollision[] | null>(null)
  const [newlyCreatedServices, setNewlyCreatedServices] = useState<
    ExternalServiceInfo[]
  >([])
  const [targetSshServerId, setTargetSshServerId] = useState<number | null>(
    null
  )

  // Form initialization
  const form = useForm<ManualProjectFormValues>({
    resolver,
    mode: 'onSubmit',
    defaultValues: {
      name: defaultValues?.name ?? '',
      sourceType: defaultValues?.sourceType ?? 'manual',
      imageUrl: defaultValues?.imageUrl ?? '',
      port: defaultValues?.port ?? 3000,
      environmentVariables: defaultValues?.environmentVariables ?? [],
      storageServices: defaultValues?.storageServices ?? [],
    },
  })

  const formErrors = form.formState.errors
  const formErrorsRef = useRef(formErrors)
  useEffect(() => {
    formErrorsRef.current = formErrors
  })

  useEffect(() => {
    const errors = formErrorsRef.current
    const fieldsToTrigger: Array<FieldPath<ManualProjectFormValues>> = []
    const providedBlockedIndices: number[] = []
    const topLevelFields = [
      'name',
      'sourceType',
      'imageUrl',
      'port',
      'storageServices',
    ] as const

    for (const field of topLevelFields) {
      const err = errors[field]
      if (err && err.type !== 'server' && err.type !== 'manual') {
        fieldsToTrigger.push(field)
      }
    }

    const envVarErrors = errors.environmentVariables
    if (Array.isArray(envVarErrors)) {
      envVarErrors.forEach((itemErrors, index) => {
        if (!itemErrors) return
        if (itemErrors.key) {
          if (itemErrors.key.type === PROVIDED_VARIABLE_ERROR_TYPE) {
            providedBlockedIndices.push(index)
          } else if (
            itemErrors.key.type !== 'server' &&
            itemErrors.key.type !== 'manual'
          ) {
            fieldsToTrigger.push(`environmentVariables.${index}.key`)
          }
        }
        if (
          itemErrors.value &&
          itemErrors.value.type !== 'server' &&
          itemErrors.value.type !== 'manual'
        ) {
          fieldsToTrigger.push(`environmentVariables.${index}.value`)
        }
        if (
          itemErrors.isSecret &&
          itemErrors.isSecret.type !== 'server' &&
          itemErrors.isSecret.type !== 'manual'
        ) {
          fieldsToTrigger.push(`environmentVariables.${index}.isSecret`)
        }
      })
    }

    if (fieldsToTrigger.length === 0 && providedBlockedIndices.length === 0) {
      return
    }

    let cancelled = false
    const revalidate = async () => {
      if (fieldsToTrigger.length > 0) {
        await form.trigger(fieldsToTrigger)
      }
      if (cancelled) return
      for (const index of providedBlockedIndices) {
        form.setError(`environmentVariables.${index}.key`, {
          type: PROVIDED_VARIABLE_ERROR_TYPE,
          message: t('projectManualConfig.validation.providedVariableBlocked'),
        })
      }
    }
    void revalidate()
    return () => {
      cancelled = true
    }
  }, [locale, form, t])

  // Watch source type for conditional rendering
  const sourceType = useWatch({
    control: form.control,
    name: 'sourceType',
  })
  const watchedServices =
    useWatch({ control: form.control, name: 'storageServices' }) || []
  const watchedEnvVars =
    useWatch({ control: form.control, name: 'environmentVariables' }) || []
  // Fetch existing services
  const {
    data: existingServices,
    isPending: areServicesPending,
    isError: didServicesFail,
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

  // `?group=<id>`: the new service joins that project. The server resolves
  // the project's shared variables while it plans a deployment, so the join
  // happens before the image deployment is started, never after.
  const { finish, joinBeforeDeploy, continueTo, joinGroupDialog } =
    useJoinGroupAfterCreate()

  /**
   * Deploy the image entered on this form to a service that was just created
   * and then leave the page. Without it the image was dropped and the
   * service had nothing to deploy. Every failure is reported here, so it is
   * safe to run again from the join dialog's Retry.
   */
  const deployImageAndLeave = async (
    service: { id: number; slug: string },
    imageRef: string
  ) => {
    try {
      const firstDeploy = await startFirstImageDeploy(service.id, imageRef, {
        listEnvironments: async (projectId) => {
          const { data: environments } = await getEnvironments({
            path: { project_id: projectId },
            throwOnError: true,
          })
          return environments
        },
        deployImage: ({ projectId, environmentId, imageRef }) =>
          deployFromImage({
            path: {
              project_id: projectId,
              environment_id: environmentId,
            },
            body: { image_ref: imageRef },
            throwOnError: true,
          }),
      })
      if (firstDeploy.status === 'started') {
        toast.success(
          t('projectManualConfig.toast.deployingTo', {
            environment: firstDeploy.environmentName,
          })
        )
        continueTo(deploymentsAfterStartPath(service.slug))
        return
      }
      if (firstDeploy.status === 'no_environment') {
        toast.error(t('projectManualConfig.toast.noEnvironment'))
      }
      continueTo(`/projects/${service.slug}?new=true&source=${sourceType}`)
    } catch (error) {
      toast.error(
        t('projectManualConfig.toast.deployStartFailed', {
          detail: problemDetail(
            error,
            t('projectManualConfig.toast.unknownError')
          ),
        })
      )
      // Service creation does not store the image, so hand it to the
      // deploy dialog rather than making the user retype it.
      continueTo(imageDeployRetryPath(service.slug, imageRef))
    }
  }

  // Service creation mutation
  const projectMutation = useMutation({
    ...createProjectMutation(),
    meta: {
      errorTitle: t('projectManualConfig.toast.createErrorTitle'),
    },
    onSuccess: async (data) => {
      await invalidateProjectLists(queryClient)
      toast.success(t('projectManualConfig.toast.serviceCreated'))

      const imageRef = form.getValues('imageUrl')?.trim()
      if (sourceType === 'static_files' || !imageRef) {
        // Nothing to deploy from here: no ordering to protect.
        await finish(
          data,
          `/projects/${data.slug}?new=true&source=${sourceType}`
        )
        return
      }

      const deploy = () => deployImageAndLeave(data, imageRef)
      // Join first. When that fails nothing is deployed; the dialog offers
      // Retry, which joins again and then runs `deploy`.
      if (!(await joinBeforeDeploy(data, deploy))) return
      await deploy()
    },
  })

  // Environment variable management
  const addEnvironmentVariable = () => {
    const currentVars = form.getValues('environmentVariables') || []
    form.setValue(
      'environmentVariables',
      [...currentVars, { key: '', value: '', isSecret: false }],
      { shouldValidate: false }
    )
  }

  const removeEnvironmentVariable = (index: number) => {
    const currentVars = form.getValues('environmentVariables') || []
    form.setValue(
      'environmentVariables',
      currentVars.filter((_, i) => i !== index)
    )
  }

  // The selected database of a type, which a new one of that type replaces
  const getSelectedServiceOfType = useCallback(
    (typeId: string) => {
      const currentServices = form.getValues('storageServices') || []
      return availableServices.find(
        (service) =>
          currentServices.includes(service.id) &&
          normalizeTemplateServiceType(service.service_type) === typeId
      )
    },
    [form, availableServices]
  )

  // Service selection handler
  const handleServiceToggle = useCallback(
    (serviceId: number) => {
      const currentServices = form.getValues('storageServices') || []
      const result = toggleDatabaseSelection(
        currentServices,
        serviceId,
        availableServices
      )
      if (result.conflictingService) {
        toast.error(t('projectManualConfig.toast.databaseConflictTitle'), {
          description: t('projectManualConfig.toast.databaseConflictDesc', {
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
          t('projectManualConfig.toast.databaseReplaced', {
            name: service.name,
            replaced: result.replaced.map((s) => s.name).join(', '),
          })
        )
      }
    },
    [form, availableServices, t]
  )

  // Handle form submission
  const handleSubmit = async (data: ManualProjectFormValues) => {
    if (isSubmittingRef.current) return
    isSubmittingRef.current = true
    try {
      if (providedEnvironmentVariables === null) {
        toast.error(t('projectManualConfig.toast.waitProvidedVars'))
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
          type: PROVIDED_VARIABLE_ERROR_TYPE,
          message: t('projectManualConfig.validation.providedVariableBlocked'),
        })
        toast.error(t('projectManualConfig.toast.removeManagedVar'))
        return
      }
      setIsSubmitting(true)

      const finalData = {
        ...data,
        // The visible selection is authoritative. A database created in this
        // flow can still be deselected before submission.
        storageServices: Array.from(new Set(data.storageServices || [])),
      }

      if (onSubmit) {
        await onSubmit(finalData)
      } else {
        // Use default mutation
        // Determine project_type based on source_type for API compatibility
        const projectType =
          finalData.sourceType === 'static_files' ? 'static' : 'docker'
        await projectMutation.mutateAsync({
          body: {
            delivery_provider: deliveryProvider,
            name: finalData.name,
            preset: 'dockerfile', // Use dockerfile preset for manual projects
            directory: './',
            main_branch: 'main', // Placeholder for non-git projects
            source_type: finalData.sourceType as
              'docker_image' | 'static_files' | 'manual',
            // Leave repo fields empty for manual projects
            repo_name: undefined,
            repo_owner: undefined,
            git_url: undefined,
            git_provider_connection_id: undefined,
            project_type: projectType,
            automatic_deploy: false, // Manual projects don't auto-deploy
            exposed_port: finalData.port,
            target_ssh_server_id:
              sourceType !== 'static_files'
                ? (targetSshServerId ?? undefined)
                : undefined,
            storage_service_ids: finalData.storageServices || [],
            environment_variables: finalData.environmentVariables
              ?.filter((env) => env.key.trim() !== '')
              ?.map((env) => ({
                key: env.key,
                value: env.value,
                is_secret: env.isSecret,
              })),
          },
        })
      }
    } catch (error) {
      console.error('Project configuration error:', error)
    } finally {
      isSubmittingRef.current = false
      setIsSubmitting(false)
    }
  }

  // Render source type selection
  const renderSourceTypeSelection = () => (
    <div className="space-y-4">
      <FormField
        control={form.control}
        name="sourceType"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t('projectManualConfig.sourceType.label')}</FormLabel>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {SOURCE_TYPE_OPTIONS.map((option) => {
                const Icon = option.icon
                const isSelected = field.value === option.id
                return (
                  <Card
                    key={option.id}
                    className={cn(
                      'cursor-pointer transition-all hover:border-primary/50',
                      isSelected && 'border-primary ring-2 ring-primary/20'
                    )}
                    onClick={() => field.onChange(option.id)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start gap-4">
                        <div
                          className={cn(
                            'rounded-lg p-2',
                            isSelected
                              ? 'bg-primary/10 text-primary'
                              : 'bg-muted'
                          )}
                        >
                          <Icon className="h-6 w-6" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-medium">{t(option.nameKey)}</h3>
                            {option.recommended && (
                              <Badge variant="secondary" className="text-xs">
                                {t(
                                  'projectManualConfig.sourceType.recommended'
                                )}
                              </Badge>
                            )}
                            {isSelected && (
                              <Badge variant="default" className="text-xs">
                                {t('projectManualConfig.sourceType.selected')}
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground mt-1">
                            {t(option.descriptionKey)}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  )

  // Render project config
  const renderProjectConfig = () => (
    <div className="space-y-4">
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t('projectManualConfig.config.nameLabel')}</FormLabel>
            <FormControl>
              <Input
                {...field}
                placeholder={t('projectManualConfig.config.namePlaceholder')}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {(sourceType === 'docker_image' || sourceType === 'manual') && (
        <>
          <FormField
            control={form.control}
            name="imageUrl"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {t('projectManualConfig.config.imageLabel')}
                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    placeholder={t(
                      'projectManualConfig.config.imagePlaceholder'
                    )}
                  />
                </FormControl>
                <p className="text-xs text-muted-foreground">
                  {sourceType === 'manual'
                    ? t('projectManualConfig.config.imageHintManual')
                    : t('projectManualConfig.config.imageHintDocker')}
                </p>
                <FormMessage />
              </FormItem>
            )}
          />
        </>
      )}

      {sourceType === 'static_files' && (
        <Alert>
          <FileArchive className="h-4 w-4" />
          <AlertDescription>
            {t('projectManualConfig.config.staticFilesNotice')}
          </AlertDescription>
        </Alert>
      )}

      {sourceType === 'manual' && (
        <Alert>
          <Settings className="h-4 w-4" />
          <AlertDescription>
            <strong>{t('projectManualConfig.config.flexibleAlertLead')}</strong>{' '}
            {t('projectManualConfig.config.flexibleAlertIntro')}
            <ul className="list-disc list-inside mt-2 text-xs">
              <li>{t('projectManualConfig.config.flexibleItemDocker')}</li>
              <li>{t('projectManualConfig.config.flexibleItemStatic')}</li>
              <li>{t('projectManualConfig.config.flexibleItemGit')}</li>
            </ul>
          </AlertDescription>
        </Alert>
      )}

      <FormField
        control={form.control}
        name="port"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              {sourceType === 'docker_image'
                ? t('projectManualConfig.config.containerPortLabel')
                : t('projectManualConfig.config.appPortLabel')}
            </FormLabel>
            <FormControl>
              <Input
                type="number"
                min="1"
                max="65535"
                placeholder="3000"
                name={field.name}
                ref={field.ref}
                onBlur={field.onBlur}
                value={field.value ?? 3000}
                onChange={(e) => {
                  const v = e.target.valueAsNumber
                  field.onChange(Number.isNaN(v) ? undefined : v)
                }}
              />
            </FormControl>
            <p className="text-xs text-muted-foreground">
              {sourceType === 'docker_image'
                ? t('projectManualConfig.config.portHintDocker')
                : sourceType === 'static_files'
                  ? t('projectManualConfig.config.portHintStatic')
                  : t('projectManualConfig.config.portHintManual')}
            </p>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  )

  const renderAddDatabaseMenu = () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={areServicesPending}
        >
          <Plus className="h-4 w-4 mr-2" />
          {t('projectManualConfig.databases.addButton')}
          <ChevronDown className="h-4 w-4 ml-1" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {addServiceTypes.map((type) => {
          const selectedOfType = getSelectedServiceOfType(type.id)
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
                    ? t('projectManualConfig.databases.replacesExisting', {
                        name: selectedOfType.name,
                      })
                    : type.description}
                </span>
              </div>
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  // Render databases step. The API still calls these storage services, but
  // "Databases" is the user-facing concept in project creation.
  const renderDatabases = () => {
    const newlyLinkedCount = newlyCreatedServices.filter((service) =>
      watchedServices.includes(service.id)
    ).length

    return (
      <div className="space-y-4">
        {areServicesPending && (
          <div
            role="status"
            className="grid grid-cols-1 gap-3 md:grid-cols-2"
            aria-label={t('projectManualConfig.databases.loadingAria')}
          >
            <Skeleton className="h-20 w-full rounded-lg" />
            <Skeleton className="h-20 w-full rounded-lg" />
          </div>
        )}

        {didServicesFail && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="flex items-center justify-between gap-3">
              <span>{t('projectManualConfig.databases.loadError')}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refetchServices()}
              >
                {t('projectManualConfig.databases.tryAgain')}
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {availableServices.length > 0 && (
          <div>
            <h4 className="text-sm font-medium mb-3">
              {t('projectManualConfig.databases.existingHeading')}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {availableServices.map((service) => {
                const isSelected = watchedServices.includes(service.id)
                const createdDate =
                  locale === 'en'
                    ? format(new Date(service.created_at), 'MMM d, yyyy')
                    : formatLocalizedDate(locale, service.created_at, 'date')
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
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <ServiceLogo service={service.service_type} />
                          <div>
                            <CardTitle className="text-sm">
                              {service.name}
                            </CardTitle>
                            <CardDescription className="text-xs">
                              {t('projectManualConfig.databases.serviceMeta', {
                                type: service.service_type,
                                date: createdDate,
                              })}
                            </CardDescription>
                          </div>
                        </div>
                      </div>
                    </CardHeader>
                  </Card>
                )
              })}
            </div>
          </div>
        )}

        {newlyLinkedCount > 0 && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {tPlural(
                newlyLinkedCount,
                'projectManualConfig.databases.newlyLinked.one',
                'projectManualConfig.databases.newlyLinked.other'
              )}
            </AlertDescription>
          </Alert>
        )}

        {!areServicesPending &&
          !didServicesFail &&
          availableServices.length === 0 && (
            <div className="text-center py-8">
              <Database className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
              <p className="text-sm text-muted-foreground">
                {t('projectManualConfig.databases.emptyTitle')}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {t('projectManualConfig.databases.emptyDesc')}
              </p>
            </div>
          )}
      </div>
    )
  }

  // Render environment variables step
  const renderEnvVars = () => {
    const selectedDatabases = watchedServices
      .map((serviceId) =>
        availableServices.find((service) => service.id === serviceId)
      )
      .filter((service): service is ExternalServiceInfo => Boolean(service))
      .map((service) => ({
        id: service.id,
        name: service.name,
        serviceType: service.service_type,
      }))

    return (
      <div className="space-y-4">
        <ProvidedEnvironmentVariables
          preset="dockerfile"
          databases={selectedDatabases}
          onVariablesChange={setProvidedEnvironmentVariables}
        />

        <ImportEnvDialog
          isOpen={isImportEnvOpen}
          onOpenChange={setIsImportEnvOpen}
          existingKeys={
            new Set(watchedEnvVars.map((v) => v.key).filter(Boolean))
          }
          showEnvironmentSelection={false}
          onImport={async (variables) => {
            const currentVars = form.getValues('environmentVariables') || []
            const configurableVariables = variables.filter(
              (variable) =>
                !isNonOverridableProvidedEnvironmentVariable(
                  variable.key,
                  providedEnvironmentVariables ?? []
                )
            )
            const skippedCount = variables.length - configurableVariables.length
            const newVars = configurableVariables.map((v) => ({
              key: v.key,
              value: v.value,
              isSecret: isLikelySecretProjectEnvironmentVariable(v.key),
            }))
            form.setValue('environmentVariables', [...currentVars, ...newVars])
            if (skippedCount > 0) {
              toast.info(
                tPlural(
                  skippedCount,
                  'projectManualConfig.envVars.skippedToast.one',
                  'projectManualConfig.envVars.skippedToast.other'
                )
              )
            }
          }}
        />

        {watchedEnvVars.length > 0 ? (
          <div className="space-y-3">
            {watchedEnvVars.map((_, index) => (
              <Card key={index} className="border-border/70 bg-muted/15">
                <CardContent className="space-y-4 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <Badge variant="outline" className="font-normal">
                      {t('projectManualConfig.envVars.itemBadge', {
                        index: index + 1,
                      })}
                    </Badge>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeEnvironmentVariable(index)}
                      className="text-destructive hover:text-destructive h-8 w-8 p-0"
                      aria-label={t('projectManualConfig.envVars.removeAria', {
                        index: index + 1,
                      })}
                      title={t('projectManualConfig.envVars.removeTitle')}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name={`environmentVariables.${index}.key`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm">
                            {t('projectManualConfig.envVars.keyLabel')}
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              className="font-mono"
                              placeholder="DATABASE_URL"
                              autoCapitalize="none"
                              autoCorrect="off"
                              spellCheck={false}
                            />
                          </FormControl>
                          <FormMessage />
                          <ProvidedEnvironmentVariableWarning
                            variableName={watchedEnvVars[index]?.key ?? ''}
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
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm">
                            {t('projectManualConfig.envVars.valueLabel')}
                          </FormLabel>
                          <div className="relative">
                            <FormControl>
                              <Input
                                {...field}
                                type={
                                  watchedEnvVars[index]?.isSecret &&
                                  !showSecrets[index]
                                    ? 'password'
                                    : 'text'
                                }
                                className={cn(
                                  'font-mono',
                                  watchedEnvVars[index]?.isSecret && 'pr-10'
                                )}
                                placeholder={t(
                                  'projectManualConfig.envVars.valuePlaceholder'
                                )}
                              />
                            </FormControl>
                            {watchedEnvVars[index]?.isSecret && (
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
                                        'projectManualConfig.envVars.hideSecretAria'
                                      )
                                    : t(
                                        'projectManualConfig.envVars.showSecretAria'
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
                      )}
                    />
                  </div>
                  <FormField
                    control={form.control}
                    name={`environmentVariables.${index}.isSecret`}
                    render={({ field }) => (
                      <FormItem className="flex items-start gap-3 space-y-0 rounded-md border bg-background/70 p-3">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            className="mt-0.5"
                          />
                        </FormControl>
                        <div className="space-y-1">
                          <FormLabel className="text-sm">
                            {t('projectManualConfig.envVars.treatAsSecret')}
                          </FormLabel>
                          <p className="text-xs text-muted-foreground">
                            {t('projectManualConfig.envVars.treatAsSecretDesc')}
                          </p>
                        </div>
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <Settings className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground">
              {t('projectManualConfig.envVars.emptyTitle')}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {t('projectManualConfig.envVars.emptyDesc')}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={addEnvironmentVariable}
            >
              <Plus className="h-4 w-4 mr-2" />
              {t('projectManualConfig.envVars.addFirstButton')}
            </Button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className={cn('space-y-6', className)}>
      <Form {...form}>
        <form
          onSubmit={(event) => {
            void form.handleSubmit(handleSubmit)(event)
          }}
          className="space-y-6"
        >
          {/* Source Type Selection */}
          <Card>
            <CardHeader>
              <CardTitle>
                {t('projectManualConfig.card.sourceTypeTitle')}
              </CardTitle>
              <CardDescription>
                {t('projectManualConfig.card.sourceTypeDesc')}
              </CardDescription>
            </CardHeader>
            <CardContent>{renderSourceTypeSelection()}</CardContent>
          </Card>

          {/* Project Configuration */}
          <Card>
            <CardHeader>
              <CardTitle>{t('projectManualConfig.card.configTitle')}</CardTitle>
              <CardDescription>
                {t('projectManualConfig.card.configDesc')}
              </CardDescription>
            </CardHeader>
            <CardContent>{renderProjectConfig()}</CardContent>
          </Card>

          {/* Databases — not applicable for static-only projects */}
          {sourceType !== 'static_files' && (
            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5">
                  <CardTitle>
                    {t('projectManualConfig.card.databasesTitle')}
                  </CardTitle>
                  <CardDescription>
                    {t('projectManualConfig.card.databasesDesc')}
                  </CardDescription>
                </div>
                {renderAddDatabaseMenu()}
              </CardHeader>
              <CardContent>{renderDatabases()}</CardContent>
            </Card>
          )}

          {/* Environment Variables */}
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <CardTitle>
                  {t('projectManualConfig.card.envVarsTitle')}
                </CardTitle>
                <CardDescription>
                  {t('projectManualConfig.card.envVarsDesc')}
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsImportEnvOpen(true)}
                >
                  <Upload className="h-4 w-4 mr-2" />
                  {t('projectManualConfig.envVars.importButton')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addEnvironmentVariable}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  {t('projectManualConfig.envVars.addButton')}
                </Button>
              </div>
            </CardHeader>
            <CardContent>{renderEnvVars()}</CardContent>
          </Card>

          {/* Deploy target (instance admin only, container workloads) */}
          {sourceType !== 'static_files' && (
            <DeployTargetSelector
              value={targetSshServerId}
              onChange={setTargetSshServerId}
              disabled={isSubmitting}
            />
          )}

          {/* Submit */}
          <DeliveryProjectOption
            value={deliveryProvider}
            onChange={setDeliveryProvider}
          />
          <div className="flex justify-end gap-3">
            {onCancel && (
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={isSubmitting}
              >
                {t('projectManualConfig.actions.cancel')}
              </Button>
            )}
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t('projectManualConfig.actions.creating')}
                </>
              ) : (
                <>
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  {t('projectManualConfig.actions.create')}
                </>
              )}
            </Button>
          </div>
        </form>
      </Form>

      {joinGroupDialog}

      {/* Create Service Dialog */}
      <CreateServiceDialog
        open={isCreateServiceDialogOpen && !!selectedServiceType}
        onOpenChange={(open) => {
          setIsCreateServiceDialogOpen(open)
          if (!open) {
            setSelectedServiceType(null)
          }
        }}
        serviceType={selectedServiceType || 'postgres'}
        successMessage={(service) =>
          t('projectManualConfig.databases.createdSuccess', {
            name: service.name,
          })
        }
        onSuccess={(service: ExternalServiceInfo) => {
          setIsCreateServiceDialogOpen(false)
          setNewlyCreatedServices((previousServices) =>
            previousServices.some((item) => item.id === service.id)
              ? previousServices
              : [...previousServices, service]
          )
          setSelectedServiceType(null)
          linkCreatedDatabase(service)
          void refetchServices()
        }}
      />
    </div>
  )
}
