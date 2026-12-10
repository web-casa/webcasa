// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  listDataImportsQueryKey,
  listRootContainersOptions,
  startDataImportMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  DataImportRunResponse,
  DataImportSpec,
} from '@/api/client/types.gen'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { ConfirmNameBadge } from '@/components/ui/confirm-name-badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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
import { Checkbox } from '@/components/ui/checkbox'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { useI18n } from '@/i18n'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Eye, EyeOff, Loader2, Upload } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import {
  activeImportConflict,
  buildStartRequest,
  importFormSchema,
  objectNounPluralLabel,
  problemCode,
  problemDetail,
  schemeProblem,
  sourcePathHint,
  suggestedTargetDatabases,
  targetDatabaseHint,
  type ImportFormValues,
} from './import-state'

interface DataImportFormProps {
  serviceId: number
  serviceType: string
  spec: DataImportSpec
  /** Whether an import can start now; the form stays visible either way. */
  available: boolean
  defaultTimeoutMinutes: number
  maxTimeoutMinutes: number
  /** Called with the run the server accepted. */
  onStarted: (run: DataImportRunResponse) => void
  /** Pre-filled target, e.g. from "Import again" on a run. */
  initialTarget?: string
}

export function DataImportForm({
  serviceId,
  serviceType,
  spec,
  available,
  defaultTimeoutMinutes,
  maxTimeoutMinutes,
  onStarted,
  initialTarget,
}: DataImportFormProps) {
  const { locale, t } = useI18n()
  const queryClient = useQueryClient()
  const [showSource, setShowSource] = useState(false)
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()

  const schema = useMemo(
    () => importFormSchema(maxTimeoutMinutes, spec.max_target_length, t),
    [maxTimeoutMinutes, spec.max_target_length, t]
  )
  const resolver = useMemo(() => zodResolver(schema), [schema])
  const form = useForm<ImportFormValues>({
    resolver,
    defaultValues: {
      sourceUrl: '',
      targetDatabase: initialTarget ?? '',
      replace: false,
      confirmTargetDatabase: '',
      timeoutMinutes: defaultTimeoutMinutes,
    },
  })

  // Re-validate only already-errored client fields on live locale switches so
  // validation messages update in place without clearing inputs or wiping
  // server errors (e.g. target-not-empty on `replace`).
  const errorsRef = useRef(form.formState.errors)
  useEffect(() => {
    errorsRef.current = form.formState.errors
  })
  const prevLocaleRef = useRef(locale)
  const triggerValidation = form.trigger
  useEffect(() => {
    if (prevLocaleRef.current === locale) return
    prevLocaleRef.current = locale
    const currentErrors = errorsRef.current
    const clientFields: Array<keyof ImportFormValues> = [
      'sourceUrl',
      'targetDatabase',
      'replace',
      'confirmTargetDatabase',
      'timeoutMinutes',
    ]
    const fieldsToRevalidate = clientFields.filter((field) => {
      const err = currentErrors[field]
      return Boolean(err && err.type !== 'server' && err.type !== 'manual')
    })
    if (fieldsToRevalidate.length > 0) {
      void triggerValidation(fieldsToRevalidate)
    }
  }, [locale, triggerValidation])

  // Existing databases, offered as targets. Best effort: the explorer may not
  // support this engine, and typing a name always works.
  const { data: containers } = useQuery({
    ...listRootContainersOptions({ path: { service_id: serviceId } }),
    enabled: available,
    retry: false,
  })
  const suggestions = suggestedTargetDatabases(
    serviceType,
    containers?.map((container) => container.name)
  )

  const sourceUrl = useWatch({ control: form.control, name: 'sourceUrl' })
  const targetDatabase = useWatch({
    control: form.control,
    name: 'targetDatabase',
  })
  const replace = useWatch({ control: form.control, name: 'replace' })
  const sourceSchemeProblem = schemeProblem(sourceUrl, spec.source_schemes, t)

  const start = useMutation({
    ...startDataImportMutation(),
    retry: false,
    onSuccess: (run) => {
      queryClient.invalidateQueries({
        queryKey: listDataImportsQueryKey({ path: { id: serviceId } }),
      })
      form.reset({
        ...form.getValues(),
        sourceUrl: '',
        replace: false,
        confirmTargetDatabase: '',
      })
      setShowSource(false)
      toast.success(t('serviceDataImport.toast.startedTitle'), {
        description: t('serviceDataImport.toast.startedDesc', {
          target: run.target_database,
        }),
      })
      onStarted(run)
    },
    onError: (error, variables) => {
      if (handleSensitiveActionError(error, () => start.mutate(variables))) {
        return
      }
      if (activeImportConflict(error) !== undefined) {
        queryClient.invalidateQueries({
          queryKey: listDataImportsQueryKey({ path: { id: serviceId } }),
        })
        toast.info(t('serviceDataImport.toast.alreadyRunningTitle'), {
          description: t('serviceDataImport.toast.alreadyRunningDesc'),
        })
        return
      }
      if (problemCode(error) === 'target-not-empty') {
        form.setError('replace', {
          type: 'server',
          message: 'target-not-empty',
        })
      }
      toast.error(t('serviceDataImport.toast.startFailedTitle'), {
        description: problemDetail(error, t),
      })
    },
  })

  const onSubmit = (values: ImportFormValues) => {
    start.mutate({
      path: { id: serviceId },
      body: buildStartRequest(values),
    })
  }

  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle className="text-lg">
          {t('serviceDataImport.form.cardTitle')}
        </CardTitle>
        <CardDescription>
          {t('serviceDataImport.form.cardDescription')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="sourceUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('serviceDataImport.form.sourceUrlLabel')}
                  </FormLabel>
                  <div className="flex gap-2">
                    <FormControl>
                      <Input
                        type={showSource ? 'text' : 'password'}
                        autoComplete="off"
                        spellCheck={false}
                        placeholder={spec.source_url_example}
                        className="font-mono"
                        {...field}
                      />
                    </FormControl>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={
                        showSource
                          ? t('serviceDataImport.form.hideSourceAria')
                          : t('serviceDataImport.form.showSourceAria')
                      }
                      onClick={() => setShowSource((shown) => !shown)}
                    >
                      {showSource ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                  <FormDescription>
                    {t('serviceDataImport.form.sourceDescriptionPrefix', {
                      engine: spec.engine_label,
                    })}{' '}
                    <code className="break-all text-xs">
                      {spec.source_url_example}
                    </code>
                    {t('serviceDataImport.form.sourceDescriptionSuffix', {
                      pathHint: sourcePathHint(serviceType, t),
                    })}
                    {spec.allowed_source_options.length > 0 && (
                      <>
                        {' '}
                        {t('serviceDataImport.form.acceptedOptions', {
                          options: spec.allowed_source_options.join(', '),
                        })}
                      </>
                    )}
                  </FormDescription>
                  {sourceSchemeProblem && (
                    <p className="text-sm text-destructive">
                      {sourceSchemeProblem}
                    </p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="targetDatabase"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('serviceDataImport.form.targetDatabaseLabel')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="myapp_production"
                      className="font-mono"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    {targetDatabaseHint(serviceType, t)}
                  </FormDescription>
                  {suggestions.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        {t('serviceDataImport.form.existingLabel')}
                      </span>
                      {suggestions.map((name) => (
                        <Button
                          key={name}
                          type="button"
                          size="sm"
                          variant={
                            name === targetDatabase ? 'default' : 'outline'
                          }
                          className="rounded-full px-2.5 font-mono text-xs"
                          aria-pressed={name === targetDatabase}
                          aria-label={t(
                            'serviceDataImport.form.selectExistingAria',
                            { name }
                          )}
                          onClick={() =>
                            form.setValue('targetDatabase', name, {
                              shouldValidate: true,
                            })
                          }
                        >
                          {name}
                        </Button>
                      ))}
                    </div>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="replace"
              render={({ field, fieldState }) => (
                <FormItem className="flex flex-row items-start gap-3 rounded-md border p-4">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={(checked) => {
                        field.onChange(checked === true)
                        form.clearErrors('replace')
                      }}
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel>
                      {t('serviceDataImport.form.replaceLabel')}
                    </FormLabel>
                    <FormDescription>
                      {t('serviceDataImport.form.replaceDescription', {
                        objects: objectNounPluralLabel(spec.object_noun, t),
                      })}
                    </FormDescription>
                    {fieldState.error?.type === 'server' &&
                    fieldState.error.message === 'target-not-empty' ? (
                      <p className="text-sm font-medium text-destructive">
                        {t('serviceDataImport.form.targetNotEmptyError')}
                      </p>
                    ) : (
                      <FormMessage />
                    )}
                  </div>
                </FormItem>
              )}
            />

            {replace && (
              <FormField
                control={form.control}
                name="confirmTargetDatabase"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {targetDatabase.trim() ? (
                        <>
                          {t('serviceDataImport.form.confirmLabelPrefix')}{' '}
                          <ConfirmNameBadge value={targetDatabase.trim()} />{' '}
                          {t('serviceDataImport.form.confirmLabelSuffix')}
                        </>
                      ) : (
                        t('serviceDataImport.form.confirmLabelEmpty')
                      )}
                    </FormLabel>
                    <FormControl>
                      <Input
                        autoComplete="off"
                        spellCheck={false}
                        className="font-mono"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="timeoutMinutes"
              render={({ field }) => (
                <FormItem className="max-w-xs">
                  <FormLabel>
                    {t('serviceDataImport.form.timeoutLabel')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={1}
                      max={maxTimeoutMinutes}
                      value={Number.isNaN(field.value) ? '' : field.value}
                      onChange={(event) =>
                        field.onChange(event.target.valueAsNumber)
                      }
                    />
                  </FormControl>
                  <FormDescription>
                    {t('serviceDataImport.form.timeoutDescription')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Alert variant={spec.atomic ? 'default' : 'warning'}>
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>
                {spec.atomic
                  ? t('serviceDataImport.form.atomicTitle')
                  : t('serviceDataImport.form.nonAtomicTitle')}
              </AlertTitle>
              <AlertDescription>
                {spec.atomic
                  ? t('serviceDataImport.form.atomicDescription', {
                      engine: spec.engine_label,
                    })
                  : t('serviceDataImport.form.nonAtomicDescription', {
                      engine: spec.engine_label,
                    })}
              </AlertDescription>
            </Alert>

            <div className="flex justify-end">
              <Button type="submit" disabled={!available || start.isPending}>
                {start.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="mr-2 h-4 w-4" />
                )}
                {t('serviceDataImport.form.submitButton')}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
      {verificationDialog}
    </Card>
  )
}
