// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ProjectResponse } from '@/api/client'
import { BranchSelector } from '@/components/deployments/BranchSelector'
import { useI18n, type I18nContextValue } from '@/i18n'
import { useEffect, useMemo, useState } from 'react'

function buildEnvironmentFormSchema(t: I18nContextValue['t']) {
  return z.object({
    name: z.string().min(1, t('env.nameRequired')).max(50),
    branch: z.string().min(1, t('env.branchRequired')),
  })
}

type FormValues = z.infer<ReturnType<typeof buildEnvironmentFormSchema>>

interface CreateEnvironmentDialogProps {
  onSubmit: (values: FormValues) => Promise<void>
  open: boolean
  onOpenChange: (open: boolean) => void
  project?: ProjectResponse
}

export function CreateEnvironmentDialog({
  onSubmit,
  open,
  onOpenChange,
  project,
}: CreateEnvironmentDialogProps) {
  const { t, locale } = useI18n()
  const [branchError, setBranchError] = useState<string | null>(null)
  const resolver = useMemo(
    () => zodResolver(buildEnvironmentFormSchema(t)),
    [t]
  )
  const form = useForm<FormValues>({
    resolver,
    defaultValues: {
      name: '',
      branch: project?.main_branch || 'main',
    },
  })

  // Refresh existing validation error messages when language changes without resetting form state.
  useEffect(() => {
    const errorFields = Object.keys(form.formState.errors) as Array<
      keyof FormValues
    >
    if (errorFields.length > 0) {
      void form.trigger(errorFields)
    }
  }, [locale, form])

  const handleSubmit = async (values: FormValues) => {
    await onSubmit(values)
    form.reset()
    setBranchError(null)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-4"
          >
            <DialogHeader>
              <DialogTitle>{t('env.createTitle')}</DialogTitle>
              <DialogDescription>
                {t('env.createDescription')}
              </DialogDescription>
            </DialogHeader>

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('env.nameLabel')}</FormLabel>
                  <FormControl>
                    <Input placeholder={t('env.namePlaceholder')} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="branch"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('env.branchLabel')}</FormLabel>
                  <FormControl>
                    {project?.repo_owner && project?.repo_name ? (
                      <BranchSelector
                        repoOwner={project.repo_owner}
                        repoName={project.repo_name}
                        connectionId={project.git_provider_connection_id || 0}
                        defaultBranch={project.main_branch}
                        value={field.value}
                        onChange={(val) => {
                          field.onChange(val)
                          setBranchError(null)
                        }}
                        onError={setBranchError}
                      />
                    ) : (
                      <Input
                        placeholder={t('env.branchPlaceholder')}
                        {...field}
                      />
                    )}
                  </FormControl>
                  {branchError && (
                    <p className="text-sm font-medium text-destructive">
                      {branchError}
                    </p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting
                  ? t('env.creating')
                  : t('env.createSubmit')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
