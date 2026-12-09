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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { useI18n, type TranslateFn } from '@/i18n'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { useForm, useFormState, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

function createImageRetentionSchema(t: TranslateFn) {
  return z.object({
    // Empty string means "use the system default" and is sent as an explicit
    // null, which clears the per-project override.
    imageRetentionHours: z.string().refine(
      (value) => {
        if (value.trim() === '') return true
        const parsed = Number(value)
        return Number.isInteger(parsed) && parsed >= 1 && parsed <= 8760
      },
      { message: t('projectDeploy.retention.rangeError') }
    ),
  })
}

type FormValues = z.infer<ReturnType<typeof createImageRetentionSchema>>

/**
 * How long built images survive, which is in practice the rollback window —
 * a rollback needs the target deployment's image to still exist.
 */
export function ImageRetentionCard({
  project,
  refetch,
}: {
  project: ProjectResponse
  refetch: () => void
}) {
  const { t, locale } = useI18n()
  const updateProjectSettings = useMutation({
    ...updateProjectSettingsMutation(),
    meta: { errorTitle: t('projectDeploy.retention.errorTitle') },
  })

  const resolver = useMemo(
    () => zodResolver(createImageRetentionSchema(t)),
    [t]
  )

  const form = useForm<FormValues>({
    resolver,
    defaultValues: {
      imageRetentionHours:
        project?.image_retention_hours != null
          ? String(project.image_retention_hours)
          : '',
    },
  })

  const { isDirty, errors } = useFormState({ control: form.control })
  const errorsRef = useRef(errors)
  useEffect(() => {
    errorsRef.current = errors
  })
  useEffect(() => {
    const err = errorsRef.current.imageRetentionHours
    if (err && err.type !== 'server' && err.type !== 'manual') {
      void form.trigger('imageRetentionHours')
    }
  }, [locale, form])

  const retentionInput = useWatch({
    control: form.control,
    name: 'imageRetentionHours',
  })
  const retentionHours =
    retentionInput.trim() === '' ? null : Number(retentionInput)

  const handleSave = async (values: FormValues) => {
    if (!project?.id) return
    const trimmed = values.imageRetentionHours.trim()
    // `toast.promise` returns a toast handle, not the request: await the
    // mutation itself so the refetch sees the saved value.
    try {
      await updateProjectSettings.mutateAsync({
        path: { project_id: project.id },
        body: {
          // Explicit null clears the override back to the system default.
          image_retention_hours: trimmed === '' ? null : parseInt(trimmed, 10),
        },
      })
    } catch {
      // The mutation's errorTitle already explains the failure.
      return
    }
    form.reset(values)
    toast.success(t('projectDeploy.retention.toastSaved'))
    refetch()
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSave)}>
        <Card id="setting-image-retention" className="scroll-mt-4">
          <CardHeader>
            <CardTitle>{t('projectDeploy.retention.title')}</CardTitle>
            <CardDescription>
              {t('projectDeploy.retention.description')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FormField
              control={form.control}
              name="imageRetentionHours"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('projectDeploy.retention.label')}</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={1}
                      max={8760}
                      placeholder={t('projectDeploy.retention.placeholder')}
                      className="max-w-xs"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {retentionHours !== null && retentionHours < 48 && (
              <p className="mt-3 text-sm text-destructive">
                {t('projectDeploy.retention.shortWindowWarning', {
                  hours: retentionHours,
                })}
              </p>
            )}
          </CardContent>
          <CardFooter>
            <p>{t('projectDeploy.retention.footerHint')}</p>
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
