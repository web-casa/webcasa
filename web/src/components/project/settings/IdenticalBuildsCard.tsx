// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorAlert } from '@/components/utils/ErrorAlert'
import { useIdenticalBuilds } from '@/hooks/useIdenticalBuilds'
import { useI18n, type Locale, type TranslateFn } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import { describeActivity } from '@/lib/identical-builds'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

function createIdenticalBuildsSchema(_t?: TranslateFn) {
  return z.object({
    mode: z.enum(['parallel', 'queue', 'share']),
    scope: z.enum(['source', 'fingerprint']),
  })
}

type FormValues = z.infer<ReturnType<typeof createIdenticalBuildsSchema>>

const IDENTICAL_BUILD_FIELDS = ['mode', 'scope'] as const

function localizeModeOption(
  option: { id: string; label: string; description: string; example: string },
  locale: Locale,
  t: TranslateFn
) {
  if (locale === 'en') return option
  switch (option.id) {
    case 'parallel':
      return {
        ...option,
        label: t('projectBuild.identical.mode.parallel.label'),
        description: t('projectBuild.identical.mode.parallel.description'),
        example: t('projectBuild.identical.mode.parallel.example'),
      }
    case 'queue':
      return {
        ...option,
        label: t('projectBuild.identical.mode.queue.label'),
        description: t('projectBuild.identical.mode.queue.description'),
        example: t('projectBuild.identical.mode.queue.example'),
      }
    case 'share':
      return {
        ...option,
        label: t('projectBuild.identical.mode.share.label'),
        description: t('projectBuild.identical.mode.share.description'),
        example: t('projectBuild.identical.mode.share.example'),
      }
    default:
      return option
  }
}

function localizeScopeOption(
  option: { id: string; label: string; description: string },
  locale: Locale,
  t: TranslateFn
) {
  if (locale === 'en') return option
  switch (option.id) {
    case 'fingerprint':
      return {
        ...option,
        label: t('projectBuild.identical.scope.fingerprint.label'),
        description: t('projectBuild.identical.scope.fingerprint.description'),
      }
    case 'source':
      return {
        ...option,
        label: t('projectBuild.identical.scope.source.label'),
        description: t('projectBuild.identical.scope.source.description'),
      }
    default:
      return option
  }
}

/**
 * What this project's builds do when another project (or environment) is
 * already building the same image. Keyed by project, so an unsaved choice
 * never carries over to the next project this stays mounted for.
 */
export function IdenticalBuildsCard({ projectId }: { projectId: number }) {
  return <ProjectIdenticalBuilds key={projectId} projectId={projectId} />
}

function ProjectIdenticalBuilds({ projectId }: { projectId: number }) {
  const { t, locale } = useI18n()
  const { query, save } = useIdenticalBuilds(projectId)
  const data = query.data
  const resolver = useMemo(
    () => zodResolver(createIdenticalBuildsSchema(t)),
    [t]
  )
  const form = useForm<FormValues>({
    resolver,
    defaultValues: { mode: 'parallel', scope: 'source' },
  })
  const { reset } = form
  const formErrors = form.formState.errors
  const formErrorsRef = useRef(formErrors)
  useEffect(() => {
    formErrorsRef.current = formErrors
  })
  useEffect(() => {
    const clientFields: Array<keyof FormValues> = []
    for (const key of IDENTICAL_BUILD_FIELDS) {
      const err = formErrorsRef.current[key]
      if (err && err.type !== 'server' && err.type !== 'manual') {
        clientFields.push(key)
      }
    }
    if (clientFields.length > 0) {
      void form.trigger(clientFields)
    }
  }, [locale, form])

  // Load the saved value once it arrives, and again after every save.
  useEffect(() => {
    if (data) reset({ mode: data.mode, scope: data.scope })
  }, [data, reset])

  const onSubmit = (values: FormValues) =>
    save.mutate(values, {
      onSuccess: (saved) => {
        toast.success(
          saved.mode === 'parallel'
            ? t('projectBuild.identical.toastParallel')
            : t('projectBuild.identical.toastCoordinated')
        )
      },
      onError: (error) =>
        toast.error(t('projectBuild.identical.saveErrorTitle'), {
          description: problemDetail(
            error,
            t('projectBuild.identical.tryAgain')
          ),
        }),
    })

  const mode = useWatch({ control: form.control, name: 'mode' })
  const activity = data ? describeActivity(data.activity, t) : null
  const editable = data?.can_edit ?? false

  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      <Card id="setting-identical-builds" className="scroll-mt-4">
        <CardHeader>
          <CardTitle>{t('projectBuild.identical.title')}</CardTitle>
          <CardDescription>
            {t('projectBuild.identical.description')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {query.isPending && (
            <div className="space-y-2" aria-busy="true">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          )}
          {query.isError && (
            <ErrorAlert
              title={t('projectBuild.identical.loadErrorTitle')}
              description={problemDetail(
                query.error,
                t('projectBuild.identical.tryAgain')
              )}
              retry={() => void query.refetch()}
            />
          )}
          {data && (
            <>
              <Controller
                control={form.control}
                name="mode"
                render={({ field }) => (
                  <RadioGroup
                    value={field.value}
                    onValueChange={field.onChange}
                    aria-label={t('projectBuild.identical.modeAriaLabel')}
                    disabled={!editable || save.isPending}
                    className="gap-0 divide-y rounded-lg border"
                  >
                    {data.modes.map((rawOption) => {
                      const option = localizeModeOption(rawOption, locale, t)
                      return (
                        <div
                          key={option.id}
                          className="flex items-start gap-3 p-3"
                        >
                          <RadioGroupItem
                            id={`identical-build-mode-${option.id}`}
                            value={option.id}
                            className="mt-0.5"
                          />
                          <div className="min-w-0 space-y-0.5">
                            <Label
                              htmlFor={`identical-build-mode-${option.id}`}
                            >
                              {option.label}
                            </Label>
                            <p className="text-sm text-muted-foreground">
                              {option.description}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {t('projectBuild.identical.example', {
                                example: option.example,
                              })}
                            </p>
                          </div>
                        </div>
                      )
                    })}
                  </RadioGroup>
                )}
              />
              {mode !== 'parallel' && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">
                    {t('projectBuild.identical.whichWaitHeading')}
                  </p>
                  <Controller
                    control={form.control}
                    name="scope"
                    render={({ field }) => (
                      <RadioGroup
                        value={field.value}
                        onValueChange={field.onChange}
                        aria-label={t(
                          'projectBuild.identical.whichWaitAriaLabel'
                        )}
                        disabled={!editable || save.isPending}
                        className="grid-cols-1 gap-2 md:grid-cols-2"
                      >
                        {data.scopes.map((rawOption) => {
                          const option = localizeScopeOption(
                            rawOption,
                            locale,
                            t
                          )
                          return (
                            <div
                              key={option.id}
                              className="flex items-start gap-3 rounded-lg border p-3"
                            >
                              <RadioGroupItem
                                id={`identical-build-scope-${option.id}`}
                                value={option.id}
                                className="mt-0.5"
                              />
                              <div className="min-w-0 space-y-0.5">
                                <Label
                                  htmlFor={`identical-build-scope-${option.id}`}
                                >
                                  {option.label}
                                </Label>
                                <p className="text-xs text-muted-foreground">
                                  {option.description}
                                </p>
                              </div>
                            </div>
                          )
                        })}
                      </RadioGroup>
                    )}
                  />
                </div>
              )}
              {activity && (
                <p className="text-sm text-muted-foreground" role="status">
                  {activity}
                </p>
              )}
            </>
          )}
        </CardContent>
        <CardFooter>
          <p>
            {editable || !data
              ? t('projectBuild.identical.footerEditable', {
                  minutes: Math.round((data?.max_wait_seconds ?? 5400) / 60),
                })
              : t('projectBuild.identical.footerReadonly')}
          </p>
          <Button
            type="submit"
            size="sm"
            disabled={
              !data || !editable || !form.formState.isDirty || save.isPending
            }
          >
            {save.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            {t('common.save')}
          </Button>
        </CardFooter>
      </Card>
    </form>
  )
}
