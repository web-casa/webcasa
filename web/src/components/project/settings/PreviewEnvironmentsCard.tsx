// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { ProjectResponse } from '@/api/client'
import { updateProjectSettingsMutation } from '@/api/client/@tanstack/react-query.gen'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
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
import { Switch } from '@/components/ui/switch'
import { useI18n, type TranslateFn } from '@/i18n'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { useForm, useFormState, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

function createPreviewEnvironmentsSchema(t: TranslateFn) {
  return z
    .object({
      enablePreviewEnvironments: z.boolean(),
      previewEnvsOnDemand: z.boolean(),
      previewEnvsIdleTimeoutSeconds: z.string(),
      previewEnvsWakeTimeoutSeconds: z.string(),
    })
    .superRefine((values, ctx) => {
      if (!values.previewEnvsOnDemand) return
      const idle = parseInt(values.previewEnvsIdleTimeoutSeconds, 10)
      if (Number.isNaN(idle) || idle < 60 || idle > 86400) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['previewEnvsIdleTimeoutSeconds'],
          message: t('projectDeploy.previews.idleTimeoutError'),
        })
      }
      const wake = parseInt(values.previewEnvsWakeTimeoutSeconds, 10)
      if (Number.isNaN(wake) || wake < 5 || wake > 120) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['previewEnvsWakeTimeoutSeconds'],
          message: t('projectDeploy.previews.wakeTimeoutError'),
        })
      }
    })
}

type FormValues = z.infer<ReturnType<typeof createPreviewEnvironmentsSchema>>

const PREVIEW_FIELDS: ReadonlyArray<keyof FormValues> = [
  'enablePreviewEnvironments',
  'previewEnvsOnDemand',
  'previewEnvsIdleTimeoutSeconds',
  'previewEnvsWakeTimeoutSeconds',
]

/** Per-branch preview environments and their on-demand sleep behaviour. */
export function PreviewEnvironmentsCard({
  project,
  refetch,
}: {
  project: ProjectResponse
  refetch: () => void
}) {
  const { t, locale } = useI18n()
  const updateProjectSettings = useMutation({
    ...updateProjectSettingsMutation(),
    meta: { errorTitle: t('projectDeploy.previews.errorTitle') },
  })

  const resolver = useMemo(
    () => zodResolver(createPreviewEnvironmentsSchema(t)),
    [t]
  )

  const form = useForm<FormValues>({
    resolver,
    defaultValues: {
      enablePreviewEnvironments: project?.enable_preview_environments ?? false,
      previewEnvsOnDemand: project?.preview_envs_on_demand ?? false,
      previewEnvsIdleTimeoutSeconds: (
        project?.preview_envs_idle_timeout_seconds ?? 300
      ).toString(),
      previewEnvsWakeTimeoutSeconds: (
        project?.preview_envs_wake_timeout_seconds ?? 30
      ).toString(),
    },
  })

  const previewEnabled = useWatch({
    control: form.control,
    name: 'enablePreviewEnvironments',
  })
  const onDemandEnabled = useWatch({
    control: form.control,
    name: 'previewEnvsOnDemand',
  })

  const { isDirty, errors } = useFormState({ control: form.control })
  const errorsRef = useRef(errors)
  useEffect(() => {
    errorsRef.current = errors
  })
  useEffect(() => {
    const clientFields: Array<keyof FormValues> = []
    for (const key of PREVIEW_FIELDS) {
      const err = errorsRef.current[key]
      if (err && err.type !== 'server' && err.type !== 'manual') {
        clientFields.push(key)
      }
    }
    if (clientFields.length > 0) {
      void form.trigger(clientFields)
    }
  }, [locale, form])

  // `toast.promise` returns a toast handle, not the request: await the
  // mutation itself so the refetch sees the saved settings.
  const handleSave = async (values: FormValues) => {
    if (!project?.id) return
    try {
      await updateProjectSettings.mutateAsync({
        path: { project_id: project.id },
        body: {
          enable_preview_environments: values.enablePreviewEnvironments,
          preview_envs_on_demand: values.previewEnvsOnDemand,
          preview_envs_idle_timeout_seconds: parseInt(
            values.previewEnvsIdleTimeoutSeconds,
            10
          ),
          preview_envs_wake_timeout_seconds: parseInt(
            values.previewEnvsWakeTimeoutSeconds,
            10
          ),
        },
      })
    } catch {
      // The mutation's errorTitle already explains the failure.
      return
    }
    form.reset(values)
    toast.success(t('projectDeploy.previews.toastSaved'))
    refetch()
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSave)}>
        <Card id="setting-preview-environments" className="scroll-mt-4">
          <CardHeader>
            <CardTitle>{t('projectDeploy.previews.title')}</CardTitle>
            <CardDescription>
              {t('projectDeploy.previews.description')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="divide-y rounded-md border">
              <FormField
                control={form.control}
                name="enablePreviewEnvironments"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start justify-between gap-4 space-y-0 px-4 py-3">
                    <div className="space-y-0.5">
                      <FormLabel>
                        {t('projectDeploy.previews.enableLabel')}
                      </FormLabel>
                      <FormDescription>
                        {t('projectDeploy.previews.enableDesc')}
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
              <FormField
                control={form.control}
                name="previewEnvsOnDemand"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start justify-between gap-4 space-y-0 px-4 py-3">
                    <div className="space-y-0.5">
                      <FormLabel>
                        {t('projectDeploy.previews.onDemandLabel')}
                      </FormLabel>
                      <FormDescription>
                        {t('projectDeploy.previews.onDemandDesc')}
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        disabled={!previewEnabled}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            {onDemandEnabled && previewEnabled && (
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="previewEnvsIdleTimeoutSeconds"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('projectDeploy.previews.idleTimeoutLabel')}
                      </FormLabel>
                      <FormControl>
                        <Input type="number" min={60} max={86400} {...field} />
                      </FormControl>
                      <FormDescription>
                        {t('projectDeploy.previews.idleTimeoutDesc')}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="previewEnvsWakeTimeoutSeconds"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('projectDeploy.previews.wakeTimeoutLabel')}
                      </FormLabel>
                      <FormControl>
                        <Input type="number" min={5} max={120} {...field} />
                      </FormControl>
                      <FormDescription>
                        {t('projectDeploy.previews.wakeTimeoutDesc')}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}
          </CardContent>
          <CardFooter>
            <p>{!previewEnabled && t('projectDeploy.previews.offHint')}</p>
            <Button
              type="submit"
              size="sm"
              disabled={!isDirty || updateProjectSettings.isPending}
            >
              {updateProjectSettings.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {t('common.save')}
            </Button>
          </CardFooter>
        </Card>
      </form>
    </Form>
  )
}
