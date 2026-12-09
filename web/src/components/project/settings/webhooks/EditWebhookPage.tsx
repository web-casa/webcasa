// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { ProjectResponse } from '@/api/client'
import {
  getWebhookOptions,
  updateWebhookMutation,
  listEventTypesOptions,
} from '@/api/client/@tanstack/react-query.gen'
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
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { ErrorAlert } from '@/components/utils/ErrorAlert'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { useForm, type Path } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useI18n, type TranslateFn } from '@/i18n'
import { settingsSectionHref } from '@/lib/project-settings-sections'
import {
  localizeWebhookEventCategory,
  localizeWebhookEventDescription,
  localizeWebhookEventLabel,
} from './webhook-events'

function createWebhookFormSchema(t: TranslateFn) {
  return z.object({
    url: z
      .string()
      .min(1, t('projectWebhooks.validation.urlRequired'))
      .url(t('projectWebhooks.validation.urlInvalid')),
    events: z
      .array(z.string())
      .min(1, t('projectWebhooks.validation.eventsRequired')),
    secret: z.string().optional(),
    enabled: z.boolean(),
  })
}

type FormValues = z.infer<ReturnType<typeof createWebhookFormSchema>>

function collectClientErrorPaths(
  errorObj: unknown,
  prefix = ''
): Path<FormValues>[] {
  if (!errorObj || typeof errorObj !== 'object') return []
  const record = errorObj as Record<string, unknown>
  if (typeof record.type === 'string') {
    if (
      prefix &&
      record.type !== 'server' &&
      record.type !== 'manual' &&
      record.type !== 'root'
    ) {
      return [prefix as Path<FormValues>]
    }
    return []
  }
  const paths: Path<FormValues>[] = []
  for (const [key, value] of Object.entries(record)) {
    if (!value || key === 'ref' || key === 'root') continue
    const next = prefix ? `${prefix}.${key}` : key
    paths.push(...collectClientErrorPaths(value, next))
  }
  return paths
}

function errorMessageOf(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string' &&
    error.message
  ) {
    return error.message
  }
  return fallback
}

interface EditWebhookPageProps {
  project: ProjectResponse
}

export function EditWebhookPage({ project }: EditWebhookPageProps) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const { webhookId } = useParams()

  const {
    data: webhook,
    isLoading,
    error,
    refetch,
  } = useQuery({
    ...getWebhookOptions({
      path: {
        project_id: project.id,
        webhook_id: Number(webhookId),
      },
    }),
    enabled: !!webhookId,
  })

  // Fetch available event types from API
  const {
    data: eventTypes,
    isLoading: isLoadingEventTypes,
    isError: isEventTypesError,
  } = useQuery({
    ...listEventTypesOptions(),
  })

  const resolver = useMemo(() => zodResolver(createWebhookFormSchema(t)), [t])

  const form = useForm<FormValues>({
    resolver,
    defaultValues: {
      url: '',
      events: [],
      secret: '',
      enabled: true,
    },
  })

  const errorsRef = useRef(form.formState.errors)
  useEffect(() => {
    errorsRef.current = form.formState.errors
  })
  useEffect(() => {
    const paths = collectClientErrorPaths(errorsRef.current)
    if (paths.length > 0) {
      void form.trigger(paths)
    }
  }, [locale, form])

  // Update form when webhook data loads
  useEffect(() => {
    if (webhook) {
      form.reset({
        url: webhook.url,
        events: webhook.events || [],
        secret: '',
        enabled: webhook.enabled,
      })
    }
  }, [form, webhook])

  const updateWebhook = useMutation({
    ...updateWebhookMutation(),
    onSuccess: () => {
      toast.success(t('projectWebhooks.toast.updated'))
      navigate(settingsSectionHref(project.slug, 'integrations', 'webhooks'))
    },
    onError: (error) => {
      toast.error(
        errorMessageOf(error, t('projectWebhooks.toast.updateFailed'))
      )
    },
  })

  const onSubmit = (values: FormValues) => {
    if (!webhookId) return

    updateWebhook.mutate({
      path: {
        project_id: project.id,
        webhook_id: Number(webhookId),
      },
      body: {
        url: values.url,
        events: values.events,
        secret: values.secret || null,
        enabled: values.enabled,
      },
    })
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button
            aria-label={t('common.back')}
            variant="ghost"
            size="icon"
            disabled
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1">
            <Skeleton className="h-8 w-48 mb-2" />
            <Skeleton className="h-4 w-96" />
          </div>
        </div>
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-96 mt-2" />
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-10 w-full" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-10 w-full" />
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button
            aria-label={t('common.back')}
            variant="ghost"
            size="icon"
            onClick={() =>
              navigate(
                settingsSectionHref(project.slug, 'integrations', 'webhooks')
              )
            }
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h2 className="text-2xl font-bold tracking-tight">
              {t('projectWebhooks.edit.title')}
            </h2>
          </div>
        </div>
        <ErrorAlert
          title={t('projectWebhooks.loadOneFailedTitle')}
          description={
            error instanceof Error
              ? error.message
              : t('projectWebhooks.unexpectedError')
          }
          retry={() => refetch()}
        />
      </div>
    )
  }

  if (!webhook) {
    return null
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button
          aria-label={t('common.back')}
          variant="ghost"
          size="icon"
          onClick={() =>
            navigate(
              settingsSectionHref(project.slug, 'integrations', 'webhooks')
            )
          }
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            {t('projectWebhooks.edit.title')}
          </h2>
          <p className="text-muted-foreground">
            {t('projectWebhooks.edit.description')}
          </p>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t('projectWebhooks.form.endpointTitle')}</CardTitle>
              <CardDescription>
                {t('projectWebhooks.form.endpointDescription')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <FormField
                control={form.control}
                name="url"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('projectWebhooks.form.urlLabel')}</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="https://example.com/webhooks"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {t('projectWebhooks.form.urlDescription')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="secret"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('projectWebhooks.form.secretLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        placeholder={
                          webhook.has_secret
                            ? t('projectWebhooks.form.secretUpdatePlaceholder')
                            : t('projectWebhooks.form.secretPlaceholder')
                        }
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {webhook.has_secret
                        ? t('projectWebhooks.form.secretUpdateDescription')
                        : t('projectWebhooks.form.secretDescription')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="enabled"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">
                        {t('projectWebhooks.form.enableLabel')}
                      </FormLabel>
                      <FormDescription>
                        {t('projectWebhooks.form.enableEditDescription')}
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('projectWebhooks.form.eventsTitle')}</CardTitle>
              <CardDescription>
                {t('projectWebhooks.form.eventsDescription')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingEventTypes ? (
                <div className="space-y-4">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : isEventTypesError ? (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    {t('projectWebhooks.form.eventTypesLoadFailed')}
                  </AlertDescription>
                </Alert>
              ) : (
                <FormField
                  control={form.control}
                  name="events"
                  render={() => {
                    // Group events by category
                    const eventsByCategory =
                      eventTypes?.reduce(
                        (acc, eventType) => {
                          const category = eventType.category
                          if (!acc[category]) {
                            acc[category] = []
                          }
                          acc[category].push(eventType)
                          return acc
                        },
                        {} as Record<string, typeof eventTypes>
                      ) || {}

                    return (
                      <FormItem>
                        <div className="space-y-6">
                          {Object.entries(eventsByCategory).map(
                            ([category, events], categoryIndex) => (
                              <div key={category}>
                                {categoryIndex > 0 && (
                                  <Separator className="my-4" />
                                )}
                                <div className="space-y-4">
                                  <h4 className="text-sm font-semibold">
                                    {localizeWebhookEventCategory(
                                      category,
                                      locale,
                                      t
                                    )}
                                  </h4>
                                  <div className="space-y-4">
                                    {events.map((event) => (
                                      <FormField
                                        key={event.event_type}
                                        control={form.control}
                                        name="events"
                                        render={({ field }) => {
                                          return (
                                            <FormItem
                                              key={event.event_type}
                                              className="flex flex-row items-start space-x-3 space-y-0"
                                            >
                                              <FormControl>
                                                <Checkbox
                                                  checked={field.value?.includes(
                                                    event.event_type
                                                  )}
                                                  onCheckedChange={(
                                                    checked
                                                  ) => {
                                                    return checked
                                                      ? field.onChange([
                                                          ...field.value,
                                                          event.event_type,
                                                        ])
                                                      : field.onChange(
                                                          field.value?.filter(
                                                            (value) =>
                                                              value !==
                                                              event.event_type
                                                          )
                                                        )
                                                  }}
                                                />
                                              </FormControl>
                                              <div className="space-y-1 leading-none">
                                                <FormLabel className="font-medium cursor-pointer">
                                                  {localizeWebhookEventLabel(
                                                    event.event_type,
                                                    locale,
                                                    t
                                                  )}
                                                </FormLabel>
                                                <FormDescription className="text-xs">
                                                  {localizeWebhookEventDescription(
                                                    event.event_type,
                                                    event.description,
                                                    locale,
                                                    t
                                                  )}
                                                </FormDescription>
                                              </div>
                                            </FormItem>
                                          )
                                        }}
                                      />
                                    ))}
                                  </div>
                                </div>
                              </div>
                            )
                          )}
                        </div>
                        <FormMessage className="mt-4" />
                      </FormItem>
                    )
                  }}
                />
              )}
            </CardContent>
          </Card>

          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                navigate(
                  settingsSectionHref(project.slug, 'integrations', 'webhooks')
                )
              }
              disabled={updateWebhook.isPending}
            >
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={updateWebhook.isPending}>
              {updateWebhook.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {t('projectWebhooks.edit.submit')}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  )
}
