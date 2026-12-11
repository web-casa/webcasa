// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  updateServiceMutation,
  getServiceTypeParametersOptions,
} from '@/api/client/@tanstack/react-query.gen'
import { ExternalServiceInfo, ServiceTypeRoute } from '@/api/client/types.gen'
import { Button } from '@/components/ui/button'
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
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useI18n } from '@/i18n'
import {
  localizeServiceEnumValue,
  localizeServiceFieldDescription,
  localizeServiceFieldLabel,
} from '@/lib/service-schema-i18n'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import * as z from 'zod'
import { getSupportedImages } from './UpgradeServiceDialog'
import {
  ENV_OVERRIDES_PARAMETER,
  buildEnvPatch,
  formatEnvText,
  envPlaceholder,
  isObjectSchemaProperty,
  parseEnvText,
  readEnvOverrides,
} from './env-overrides'

const CUSTOM_IMAGE_VALUE = '__custom__'

interface EditServiceFormProps {
  service: ExternalServiceInfo
  currentParameters?: Record<string, unknown> | null
  onCancel: () => void
  onSuccess: () => void
}

export function EditServiceForm({
  service,
  currentParameters,
  onCancel,
  onSuccess,
}: EditServiceFormProps) {
  const { t, locale } = useI18n()

  // Fetch parameters for the service type
  const { data: parametersResponse, isLoading: isLoadingParameters } = useQuery(
    {
      ...getServiceTypeParametersOptions({
        path: {
          service_type: service.service_type as ServiceTypeRoute,
        },
      }),
    }
  )

  // Extract and filter parameters array from response
  // Only includes parameters where x-editable is true (excludes immutable parameters)
  const parameters = useMemo(() => {
    if (!parametersResponse) return undefined

    if (Array.isArray(parametersResponse)) return parametersResponse

    if (
      typeof parametersResponse === 'object' &&
      parametersResponse !== null &&
      'parameters' in parametersResponse
    ) {
      return (parametersResponse as { parameters: unknown }).parameters
    }

    if (
      typeof parametersResponse === 'object' &&
      parametersResponse !== null &&
      'properties' in parametersResponse
    ) {
      const schema = parametersResponse as {
        properties: Record<string, any>
        required?: string[]
      }

      return Object.entries(schema.properties)
        .filter(([, prop]) => {
          // Only include parameters that are editable (x-editable is not explicitly false)
          // If x-editable is not specified, default to true for backward compatibility
          // Object-valued parameters (the `env` overrides map) get their own
          // editor below instead of a single text input.
          return prop['x-editable'] !== false && !isObjectSchemaProperty(prop)
        })
        .map(([key, prop]) => ({
          name: key,
          description: prop.description || '',
          default_value:
            prop.default !== undefined && prop.default !== null
              ? String(prop.default)
              : '',
          required: schema.required?.includes(key) || false,
          encrypted:
            currentParameters?.[key] === '***' ||
            key.toLowerCase().includes('password') ||
            key.toLowerCase().includes('secret'),
          validation_pattern: prop.pattern || undefined,
          enum_values: Array.isArray(prop.enum)
            ? (prop.enum as string[])
            : undefined,
          type:
            prop.type === 'integer' ||
            prop.format === 'uint32' ||
            prop.format === 'int32'
              ? 'number'
              : 'string',
          x_editable: prop['x-editable'] !== false,
        }))
    }

    return undefined
  }, [parametersResponse, currentParameters])

  // Container environment overrides: offered when this service type's
  // schema has an `env` parameter (every managed engine except legacy MinIO;
  // the server refuses the variables Temps manages, naming the reason).
  const envSchema = useMemo(() => {
    if (
      !parametersResponse ||
      typeof parametersResponse !== 'object' ||
      !('properties' in parametersResponse)
    ) {
      return undefined
    }
    const prop = (parametersResponse as { properties: Record<string, any> })
      .properties[ENV_OVERRIDES_PARAMETER]
    return prop && isObjectSchemaProperty(prop)
      ? {
          description: (prop.description as string | undefined) ?? '',
          placeholder: envPlaceholder(prop),
        }
      : undefined
  }, [parametersResponse])
  const storedEnv = useMemo(
    () => readEnvOverrides(currentParameters?.[ENV_OVERRIDES_PARAMETER]),
    [currentParameters]
  )
  // An S3 service on the legacy MinIO backend shares the s3 schema, but the
  // server refuses overrides for it, so say so instead of offering an editor
  // whose save would fail.
  const envUnavailableReason =
    currentParameters?.backend === 'minio'
      ? t('serviceEdit.env.unavailableMinio')
      : undefined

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
              t('serviceEdit.validation.invalidFormat', { name: paramName })
            )
          }

          if (isRequired) {
            paramSchema[paramName] = fieldSchema.min(
              1,
              t('serviceEdit.validation.required', { name: paramName })
            )
          } else {
            paramSchema[paramName] = fieldSchema.optional()
          }
        }
      })
    }

    return z.object({
      parameters: z.object(paramSchema),
      envText: z.string().superRefine((text, ctx) => {
        const parsed = parseEnvText(text, t)
        if (!parsed.ok) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: parsed.error })
        }
      }),
    })
  }, [parameters, t])

  type FormValues = z.infer<typeof formSchema>

  const resolver = useMemo(() => zodResolver(formSchema), [formSchema])

  const form = useForm<FormValues>({
    resolver,
    mode: 'onChange',
    reValidateMode: 'onChange',
    defaultValues: {
      parameters: {},
      envText: '',
    },
  })

  // Re-validate only already-errored client fields on live locale switches so
  // validation messages update in place without clearing user inputs.
  const errorsRef = useRef(form.formState.errors)
  useEffect(() => {
    errorsRef.current = form.formState.errors
  })
  const triggerValidation = form.trigger
  useEffect(() => {
    const fieldsToRevalidate: Array<'envText' | `parameters.${string}`> = []
    const currentErrors = errorsRef.current
    if (
      currentErrors.envText &&
      currentErrors.envText.type !== 'server' &&
      currentErrors.envText.type !== 'manual'
    ) {
      fieldsToRevalidate.push('envText')
    }
    const paramErrors = currentErrors.parameters
    if (paramErrors && typeof paramErrors === 'object') {
      for (const [key, err] of Object.entries(paramErrors)) {
        if (
          err &&
          typeof err === 'object' &&
          'type' in err &&
          err.type !== 'server' &&
          err.type !== 'manual'
        ) {
          fieldsToRevalidate.push(`parameters.${key}`)
        }
      }
    }
    if (fieldsToRevalidate.length > 0) {
      void triggerValidation(fieldsToRevalidate)
    }
  }, [locale, triggerValidation])

  // Load the stored overrides, but never over an edit in progress: a
  // refetch of the service must not discard what the user typed.
  // The field is registered once the schema says the type has overrides, so
  // the schema arriving after the service also reloads it.
  useEffect(() => {
    if (!form.getFieldState('envText').isDirty) {
      form.resetField('envText', { defaultValue: formatEnvText(storedEnv) })
    }
  }, [storedEnv, envSchema, form])

  // Set default values for parameters when they are loaded
  // Uses current parameter values as defaults, falling back to empty strings
  useEffect(() => {
    if (Array.isArray(parameters)) {
      const defaultParameters = parameters.reduce<Record<string, string>>(
        (acc, param) => {
          if (param && typeof param === 'object' && 'name' in param) {
            const paramName = param.name as string
            // Priority: current value > empty string
            // For encrypted fields (passwords), keep empty to allow optional updates
            const current = currentParameters?.[paramName]
            if (current !== undefined && current !== null && current !== '') {
              acc[paramName] =
                typeof current === 'object'
                  ? JSON.stringify(current)
                  : String(current)
            } else {
              acc[paramName] = ''
            }
          }
          return acc
        },
        {}
      )
      form.setValue('parameters', defaultParameters)
    }
  }, [parameters, currentParameters, form])

  const supportedImages = getSupportedImages(service.service_type)
  const [useCustomImage, setUseCustomImage] = useState(false)

  // Determine if the docker_image field value matches a supported image
  const dockerImageValue = useWatch({
    control: form.control,
    name: 'parameters.docker_image',
  }) as string | undefined
  const isKnownImage = supportedImages.some((s) => s.image === dockerImageValue)
  const showCustomImage =
    useCustomImage || Boolean(dockerImageValue && !isKnownImage)

  const updateServiceMut = useMutation({
    ...updateServiceMutation(),
    meta: {
      errorTitle: t('serviceEdit.toast.updateFailed'),
    },
    onSuccess: () => {
      toast.success(t('serviceEdit.toast.updated'))
      onSuccess()
    },
  })

  const onSubmit = async (values: FormValues) => {
    // Convert numeric parameters from strings to numbers
    const processedParameters: Record<string, any> = {}

    if (parameters && Array.isArray(parameters)) {
      for (const param of parameters) {
        const value = values.parameters[param.name]

        // Skip empty encrypted fields (passwords)
        if (param.encrypted) {
          if (value && value !== '') {
            processedParameters[param.name] = value
          }
          // Don't include empty password fields
        } else if (value !== undefined && value !== '' && value !== null) {
          if (param.type === 'number') {
            processedParameters[param.name] = Number(value)
          } else {
            processedParameters[param.name] = value
          }
        }
      }
    } else {
      Object.assign(processedParameters, values.parameters)
    }

    if (envSchema && !envUnavailableReason) {
      const parsed = parseEnvText(values.envText, t)
      if (parsed.ok) {
        // Diff against the text the editor was loaded with (the field's
        // default), not the latest refetch: a save changes only what the
        // user edited and never removes a variable added elsewhere since.
        const loaded = parseEnvText(
          form.formState.defaultValues?.envText ?? '',
          t
        )
        const baseline = loaded.ok ? loaded.overrides : storedEnv
        const patch = buildEnvPatch(baseline, parsed.overrides)
        if (patch !== undefined) {
          processedParameters[ENV_OVERRIDES_PARAMETER] = patch
        }
      }
    }

    await updateServiceMut.mutateAsync({
      path: { id: service.id },
      body: {
        parameters: processedParameters,
      },
    })
  }

  if (isLoadingParameters) {
    return (
      <div className="space-y-4 p-4">
        <div className="h-4 w-1/4 bg-muted animate-pulse rounded" />
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-10 bg-muted animate-pulse rounded" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {Array.isArray(parameters) &&
          parameters.map((param) => {
            if (!param || typeof param !== 'object' || !('name' in param)) {
              return null
            }
            const paramObj = param as {
              name: string
              required?: boolean
              encrypted?: boolean
              validation_pattern?: string
              default_value?: string
              description?: string
              enum_values?: string[]
              type?: string
              x_editable?: boolean
            }
            const fieldLabel = localizeServiceFieldLabel(
              service.service_type,
              paramObj.name,
              paramObj.name,
              t
            )
            const fieldDescription = localizeServiceFieldDescription(
              service.service_type,
              paramObj.name,
              paramObj.description || undefined,
              t
            )

            // Render docker_image as a select with custom fallback
            if (
              paramObj.name === 'docker_image' &&
              supportedImages.length > 0
            ) {
              return (
                <FormField
                  key={paramObj.name}
                  control={form.control}
                  name={`parameters.${paramObj.name}`}
                  render={({ field }) => {
                    const selectValue = isKnownImage
                      ? (field.value as string)
                      : CUSTOM_IMAGE_VALUE

                    return (
                      <FormItem>
                        <FormLabel>{fieldLabel}</FormLabel>
                        <Select
                          value={selectValue}
                          onValueChange={(val) => {
                            if (val === CUSTOM_IMAGE_VALUE) {
                              setUseCustomImage(true)
                              field.onChange('')
                            } else {
                              setUseCustomImage(false)
                              field.onChange(val)
                            }
                          }}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue
                                placeholder={t(
                                  'serviceEdit.image.selectPlaceholder'
                                )}
                              />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {supportedImages.map((img) => (
                              <SelectItem key={img.image} value={img.image}>
                                {img.label}
                              </SelectItem>
                            ))}
                            <SelectItem value={CUSTOM_IMAGE_VALUE}>
                              {t('serviceEdit.image.customOption')}
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        {showCustomImage && (
                          <FormControl>
                            <Input
                              value={field.value as string}
                              onChange={field.onChange}
                              placeholder={t(
                                'serviceEdit.image.customPlaceholder'
                              )}
                              autoFocus
                            />
                          </FormControl>
                        )}
                        {fieldDescription && (
                          <p className="text-sm text-muted-foreground">
                            {fieldDescription}
                          </p>
                        )}
                        <FormMessage />
                      </FormItem>
                    )
                  }}
                />
              )
            }

            return (
              <FormField
                key={paramObj.name}
                control={form.control}
                name={`parameters.${paramObj.name}`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {fieldLabel}
                      {paramObj.required && (
                        <span className="text-destructive">*</span>
                      )}
                    </FormLabel>
                    <FormControl>
                      {paramObj.enum_values &&
                      paramObj.enum_values.length > 0 ? (
                        <Select
                          value={
                            (field.value as string) ||
                            paramObj.default_value ||
                            undefined
                          }
                          onValueChange={field.onChange}
                        >
                          <SelectTrigger>
                            <SelectValue
                              placeholder={
                                paramObj.default_value
                                  ? localizeServiceEnumValue(
                                      service.service_type,
                                      paramObj.name,
                                      paramObj.default_value,
                                      t
                                    )
                                  : t('serviceCreate.form.selectValue')
                              }
                            />
                          </SelectTrigger>
                          <SelectContent>
                            {paramObj.enum_values.map((choice) => (
                              <SelectItem key={choice} value={choice}>
                                {localizeServiceEnumValue(
                                  service.service_type,
                                  paramObj.name,
                                  choice,
                                  t
                                )}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          {...field}
                          value={field.value as string}
                          type={
                            paramObj.encrypted
                              ? 'password'
                              : paramObj.type === 'number'
                                ? 'number'
                                : 'text'
                          }
                          required={paramObj.required}
                          pattern={paramObj.validation_pattern || undefined}
                          placeholder={
                            paramObj.encrypted
                              ? t('serviceEdit.keepCurrentValue')
                              : paramObj.default_value || undefined
                          }
                        />
                      )}
                    </FormControl>
                    {fieldDescription && (
                      <p className="text-sm text-muted-foreground">
                        {fieldDescription}
                      </p>
                    )}
                    {paramObj.encrypted && (
                      <p className="text-xs text-muted-foreground">
                        {t('serviceEdit.keepCurrentValue')}
                      </p>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
            )
          })}

        {envSchema && envUnavailableReason && (
          <p className="text-sm text-muted-foreground">
            {envUnavailableReason}
          </p>
        )}

        {envSchema && !envUnavailableReason && (
          <FormField
            control={form.control}
            name="envText"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('serviceEdit.env.label')}</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    rows={4}
                    spellCheck={false}
                    className="font-mono text-xs"
                    placeholder={envSchema.placeholder}
                  />
                </FormControl>
                <FormDescription>
                  {t('serviceEdit.env.descriptionPrefix')}{' '}
                  {envSchema.description
                    ? `${localizeServiceFieldDescription(service.service_type, ENV_OVERRIDES_PARAMETER, envSchema.description, t)} `
                    : null}
                  {t('serviceEdit.env.descriptionSuffix')}
                  <span className="mt-1 block text-xs">
                    {t('serviceEdit.env.secretHint')}
                  </span>
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <div className="flex justify-end space-x-2">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={updateServiceMut.isPending}
          >
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            disabled={updateServiceMut.isPending || !form.formState.isValid}
          >
            {updateServiceMut.isPending
              ? t('serviceEdit.saving')
              : t('common.save')}
          </Button>
        </div>
      </form>
    </Form>
  )
}
