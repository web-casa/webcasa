// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  listAvailableContainersOptions,
  importExternalServiceMutation,
  getServiceTypeParametersOptions,
  getServiceTypesOptions,
} from '@/api/client/@tanstack/react-query.gen'
import { AvailableContainerInfo } from '@/api/client/types.gen'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Card } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ServiceLogo } from '@/components/ui/service-logo'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { PageHeader } from '@/components/layout/PageContainer'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n } from '@/i18n'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowLeft, AlertCircle, Loader2, CheckCircle } from 'lucide-react'
import { customAlphabet } from 'nanoid'
import { getServiceTypeWithFallback } from '@/lib/service-type-detector'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import * as z from 'zod'

const generateId = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 4)

function collectClientErrorPaths(
  errors: Record<string, unknown>,
  prefix = ''
): string[] {
  const paths: string[] = []
  for (const [key, value] of Object.entries(errors)) {
    if (!value || typeof value !== 'object') continue
    const path = prefix ? `${prefix}.${key}` : key
    if (
      'type' in value &&
      typeof (value as { type?: unknown }).type === 'string'
    ) {
      const errType = (value as { type: string }).type
      if (errType !== 'server' && errType !== 'manual') {
        paths.push(path)
      }
    } else {
      paths.push(
        ...collectClientErrorPaths(value as Record<string, unknown>, path)
      )
    }
  }
  return paths
}

type Step = 'select-container' | 'configure-service'

export function ImportService() {
  const { t, locale } = useI18n()
  usePageTitle(t('serviceImport.title'))
  const navigate = useNavigate()
  const { setBreadcrumbs } = useBreadcrumbs()
  const [step, setStep] = useState<Step>('select-container')
  const [selectedContainer, setSelectedContainer] =
    useState<AvailableContainerInfo | null>(null)
  const [selectedServiceType, setSelectedServiceType] = useState<string | null>(
    null
  )

  useEffect(() => {
    setBreadcrumbs([
      { label: t('serviceCreate.databasesBreadcrumb'), href: '/storage' },
      { label: t('serviceImport.title'), href: '/storage/import' },
    ])
  }, [setBreadcrumbs, t])

  // Fetch available containers
  const {
    data: containers,
    isLoading: isLoadingContainers,
    error: containersError,
  } = useQuery({
    ...listAvailableContainersOptions(),
  })

  // Memoize service type extraction for each container
  const containerServiceTypes = useMemo(() => {
    if (!containers) return {}
    return containers.reduce(
      (acc, container) => {
        acc[container.container_id] = getServiceTypeWithFallback(
          container.service_type,
          container.image
        )
        return acc
      },
      {} as Record<string, string | null>
    )
  }, [containers])

  // Fetch available service types (exclude removed managed object storage/KV types)
  const { data: rawServiceTypes } = useQuery({
    ...getServiceTypesOptions(),
  })
  const serviceTypes = useMemo(() => {
    const blocked = new Set(['s3', 'rustfs', 'blob', 'minio', 'kv'])
    return (rawServiceTypes ?? []).filter((type) => !blocked.has(type))
  }, [rawServiceTypes])

  // Fetch parameters for the selected service type
  const { data: parametersResponse, isLoading: isLoadingParameters } = useQuery(
    {
      ...getServiceTypeParametersOptions({
        path: {
          service_type: selectedServiceType as any,
        },
      }),
      enabled: !!selectedServiceType,
    }
  )

  // Extract parameters array from response
  const parameters = useMemo(() => {
    if (!parametersResponse) return undefined

    if (Array.isArray(parametersResponse)) return parametersResponse

    if (
      typeof parametersResponse === 'object' &&
      parametersResponse !== null &&
      'properties' in parametersResponse
    ) {
      const schema = parametersResponse as {
        properties: Record<string, any>
        required?: string[]
      }
      return Object.entries(schema.properties).map(([key, prop]) => ({
        name: key,
        description: prop.description || '',
        default_value:
          prop.default !== undefined && prop.default !== null
            ? String(prop.default)
            : '',
        required: schema.required?.includes(key) || false,
        encrypted:
          key.toLowerCase().includes('password') ||
          key.toLowerCase().includes('secret'),
        validation_pattern: prop.pattern || undefined,
        type:
          prop.type === 'integer' ||
          prop.format === 'uint32' ||
          prop.format === 'int32'
            ? 'number'
            : 'string',
      }))
    }

    return undefined
  }, [parametersResponse])

  // Dynamically create the form schema based on parameters
  const formSchema = useMemo(() => {
    const paramSchema: Record<
      string,
      z.ZodString | z.ZodOptional<z.ZodString>
    > = {}

    if (parameters && Array.isArray(parameters)) {
      parameters.forEach((param) => {
        if (param && typeof param === 'object' && 'name' in param) {
          const paramName = param.name as string
          const isRequired = (param as { required?: boolean }).required || false
          const validationPattern = (param as { validation_pattern?: string })
            .validation_pattern

          let fieldSchema = z.string()

          if (validationPattern) {
            fieldSchema = fieldSchema.regex(
              new RegExp(validationPattern),
              t('serviceCreate.form.invalidFormat', { field: paramName })
            )
          }

          if (isRequired) {
            paramSchema[paramName] = fieldSchema.min(
              1,
              t('serviceCreate.form.fieldRequired', { field: paramName })
            )
          } else {
            paramSchema[paramName] = fieldSchema.optional()
          }
        }
      })
    }

    return z.object({
      name: z
        .string()
        .min(1, t('serviceCreate.form.serviceNameRequired'))
        .regex(/^[a-z0-9-]+$/, t('serviceCreate.form.serviceNameInvalid')),
      parameters: z.object(paramSchema),
    })
  }, [parameters, t])

  type FormValues = z.infer<typeof formSchema>

  const resolver = useMemo(() => zodResolver(formSchema), [formSchema])

  const form = useForm<FormValues>({
    resolver,
    mode: 'onChange',
    reValidateMode: 'onChange',
    defaultValues: {
      name: selectedContainer
        ? `${selectedContainer.container_name}-${generateId()}`
        : '',
      parameters: {},
    },
  })

  const prevLocaleRef = useRef(locale)
  useEffect(() => {
    if (prevLocaleRef.current === locale) return
    prevLocaleRef.current = locale
    const clientErrorFields = collectClientErrorPaths(
      form.formState.errors as Record<string, unknown>
    )
    if (clientErrorFields.length > 0) {
      void form.trigger(clientErrorFields as (keyof FormValues)[])
    }
  }, [locale, form])

  const { setValue } = form

  // Set default values for parameters when they are loaded
  useEffect(() => {
    if (Array.isArray(parameters)) {
      const defaultParameters = parameters.reduce<Record<string, string>>(
        (acc, param) => {
          if (param && typeof param === 'object' && 'name' in param) {
            const defaultValue = (param as { default_value?: string })
              .default_value
            acc[param.name as string] =
              defaultValue && defaultValue !== 'null' ? defaultValue : ''
          }
          return acc
        },
        {}
      )
      setValue('parameters', defaultParameters)
    }
  }, [parameters, setValue])

  const importServiceMut = useMutation({
    ...importExternalServiceMutation(),
    meta: {
      errorTitle: t('serviceImport.failedToImport'),
    },
    onSuccess: () => {
      toast.success(t('serviceImport.importedSuccessfully'))
      navigate('/storage')
    },
    onError: (error) => {
      toast.error(error?.message || t('serviceImport.failedToImport'))
    },
  })

  const onSubmit = async (values: FormValues) => {
    if (!selectedContainer || !selectedServiceType) return

    await importServiceMut.mutateAsync({
      body: {
        container_id: selectedContainer.container_id,
        name: values.name,
        parameters: values.parameters || {},
        service_type: selectedServiceType as any,
      },
    })
  }

  const handleContainerSelected = (container: AvailableContainerInfo) => {
    setSelectedContainer(container)
    setSelectedServiceType(
      getServiceTypeWithFallback(container.service_type, container.image)
    )
    form.setValue('name', `${container.container_name}-${generateId()}`)
    setStep('configure-service')
  }

  const handleBackToContainers = () => {
    setStep('select-container')
    setSelectedContainer(null)
    setSelectedServiceType(null)
    form.reset()
  }

  return (
    <div className="flex-1 overflow-auto">
      <div className="w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex items-start gap-3">
          <Button asChild variant="ghost" size="icon">
            <Link
              to="/storage"
              aria-label={t('serviceImport.backToStorageAria')}
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <PageHeader
            className="min-w-0 flex-1"
            title={t('serviceImport.title')}
            description={
              step === 'select-container'
                ? t('serviceImport.selectContainerDescription')
                : t('serviceImport.configureDescription', {
                    name: selectedContainer?.container_name ?? '',
                  })
            }
          />
        </div>

        {/* Step 1: Select Container */}
        {step === 'select-container' && (
          <div className="space-y-4">
            {isLoadingContainers && (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            )}

            {containersError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  {t('serviceImport.failedToLoadContainers')}
                </AlertDescription>
              </Alert>
            )}

            {!isLoadingContainers &&
              !containersError &&
              (!containers || containers.length === 0) && (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    {t('serviceImport.noContainers')}
                  </AlertDescription>
                </Alert>
              )}

            {!isLoadingContainers &&
              !containersError &&
              containers &&
              containers.length > 0 && (
                <div className="grid gap-3">
                  {containers.map((container) => (
                    <Card
                      key={container.container_id}
                      className="p-4 cursor-pointer hover:bg-muted/50 transition-colors"
                      onClick={() => handleContainerSelected(container)}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          {containerServiceTypes[container.container_id] && (
                            <ServiceLogo
                              service={
                                containerServiceTypes[
                                  container.container_id
                                ] as any
                              }
                              className="h-10 w-10 shrink-0"
                            />
                          )}
                          <div className="flex-1 min-w-0">
                            <h3 className="font-medium">
                              {container.container_name}
                            </h3>
                            <p className="text-sm text-muted-foreground font-mono truncate">
                              {container.image}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {container.container_id.substring(0, 12)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {container.is_running && (
                            <CheckCircle className="h-4 w-4 text-green-500" />
                          )}
                          <Button
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleContainerSelected(container)
                            }}
                          >
                            {t('serviceImport.select')}
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
          </div>
        )}

        {/* Step 2: Configure Service */}
        {step === 'configure-service' && selectedContainer && (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {/* Service Type Selection */}
              <FormItem>
                <FormLabel>{t('serviceImport.serviceTypeLabel')}</FormLabel>
                <Select
                  value={selectedServiceType || ''}
                  onValueChange={setSelectedServiceType}
                >
                  <SelectTrigger>
                    <SelectValue
                      placeholder={t('serviceImport.serviceTypePlaceholder')}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {serviceTypes?.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground mt-2">
                  {t('serviceImport.serviceTypeHint')}
                </p>
              </FormItem>

              {/* Service Name */}
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('serviceCreate.serviceNameLabel')}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="my-service"
                        {...field}
                        disabled={importServiceMut.isPending}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Dynamic Parameters */}
              {selectedServiceType && isLoadingParameters && (
                <div className="text-sm text-muted-foreground py-4">
                  {t('serviceImport.loadingParameters')}
                </div>
              )}

              {selectedServiceType &&
                parameters &&
                Array.isArray(parameters) &&
                parameters.map((param) => {
                  if (
                    !param ||
                    typeof param !== 'object' ||
                    !('name' in param)
                  ) {
                    return null
                  }

                  const paramName = param.name as string
                  const paramDescription = (param as { description?: string })
                    .description
                  const isRequired =
                    (param as { required?: boolean }).required || false

                  return (
                    <FormField
                      key={paramName}
                      control={form.control}
                      name={`parameters.${paramName}`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            {paramName}
                            {isRequired && (
                              <span className="text-destructive"> *</span>
                            )}
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder={paramDescription || paramName}
                              {...field}
                              disabled={importServiceMut.isPending}
                              type={
                                (param as { encrypted?: boolean }).encrypted
                                  ? 'password'
                                  : 'text'
                              }
                            />
                          </FormControl>
                          {paramDescription && (
                            <p className="text-xs text-muted-foreground">
                              {paramDescription}
                            </p>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )
                })}

              {/* Form Actions */}
              <div className="flex gap-3 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleBackToContainers}
                  disabled={importServiceMut.isPending}
                >
                  {t('serviceImport.back')}
                </Button>
                <Button
                  type="submit"
                  disabled={
                    !selectedServiceType ||
                    isLoadingParameters ||
                    importServiceMut.isPending ||
                    !form.formState.isValid
                  }
                >
                  {importServiceMut.isPending
                    ? t('serviceImport.importing')
                    : t('serviceImport.button')}
                </Button>
              </div>
            </form>
          </Form>
        )}
      </div>
    </div>
  )
}
