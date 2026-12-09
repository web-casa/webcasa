// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useMemo, useRef } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod/v4'
import { Globe, Loader2 } from 'lucide-react'
import { createProjectMutation } from '@/api/client/@tanstack/react-query.gen'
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
import { translate, useI18n, type TranslateFn } from '@/i18n'
import { getErrorMessage } from '@/utils/errorHandling'
import { useJoinGroupAfterCreate } from '@/components/project-groups/useJoinGroupAfterCreate'

const defaultTranslate: TranslateFn = (key, values) =>
  translate('en', key, values)

/* eslint-disable react-refresh/only-export-components */
export function createExternalProjectSchema(t: TranslateFn = defaultTranslate) {
  return z.object({
    name: z.string().trim().min(1, t('projectExternalConfig.nameRequired')),
  })
}

export const externalProjectSchema = createExternalProjectSchema()
/* eslint-enable react-refresh/only-export-components */

type ExternalProjectValues = z.infer<typeof externalProjectSchema>

/**
 * Create a service for an app that runs outside Temps. Temps never deploys
 * it; it receives the app's analytics, errors and traces, and labels the
 * service External. Creating it leads straight to the ingest-key setup (or,
 * from a project's "New service", to that project).
 */
export function ExternalProjectConfigurator({
  onCancel,
}: {
  onCancel: () => void
}) {
  const { t, locale } = useI18n()
  const resolver = useMemo(
    () => zodResolver(createExternalProjectSchema(t)),
    [t]
  )
  const form = useForm<ExternalProjectValues>({
    resolver,
    defaultValues: { name: '' },
  })
  const formErrors = form.formState.errors
  const formErrorsRef = useRef(formErrors)
  useEffect(() => {
    formErrorsRef.current = formErrors
  })
  useEffect(() => {
    const err = formErrorsRef.current.name
    if (err && err.type !== 'server' && err.type !== 'manual') {
      void form.trigger('name')
    }
  }, [locale, form])

  const name = useWatch({ control: form.control, name: 'name' })
  const { finish, joinGroupDialog } = useJoinGroupAfterCreate()
  const create = useMutation({
    ...createProjectMutation(),
    onSuccess: (project) =>
      finish(project, `/projects/${project.slug}/analytics`),
  })

  const submit = (values: ExternalProjectValues) => {
    create.mutate({
      body: {
        name: values.name,
        hosting: 'external',
        // Required by the API, unused: Temps never builds this service.
        preset: 'dockerfile',
        directory: './',
        main_branch: 'main',
        source_type: 'manual',
        automatic_deploy: false,
        storage_service_ids: [],
      },
    })
  }

  return (
    <>
      <Form {...form}>
        <form
          onSubmit={(event) => void form.handleSubmit(submit)(event)}
          className="space-y-4"
        >
          <div className="flex items-start gap-3">
            <Globe className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
            <div className="space-y-1">
              <p className="text-sm font-medium">
                {t('projectExternalConfig.heading')}
              </p>
              <p className="text-sm text-muted-foreground">
                {t('projectExternalConfig.description')}
              </p>
            </div>
          </div>
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel htmlFor="external-project-name">
                  {t('projectExternalConfig.nameLabel')}
                </FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    id="external-project-name"
                    placeholder={t('projectExternalConfig.namePlaceholder')}
                    autoFocus
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {create.isError && (
            <p role="alert" className="text-sm text-destructive">
              {getErrorMessage(
                create.error,
                t('projectExternalConfig.createErrorFallback')
              )}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onCancel}>
              {t('projectExternalConfig.cancel')}
            </Button>
            <Button type="submit" disabled={!name.trim() || create.isPending}>
              {create.isPending && <Loader2 className="size-4 animate-spin" />}
              {t('projectExternalConfig.createService')}
            </Button>
          </div>
        </form>
      </Form>
      {joinGroupDialog}
    </>
  )
}
