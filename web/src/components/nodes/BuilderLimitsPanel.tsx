// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button, Field } from '@temps-sdk/ds'
import { Hammer } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  adminGetNodeOptions,
  adminSetNodeBuildLimitsMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type { NodeInfoResponse } from '@/api/client/types.gen'
import { useI18n, type TranslateFn } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import { isStaleRevision } from '@/lib/stale-revision'
import { toast } from 'sonner'

function createLimitsSchema(t: TranslateFn) {
  const integerInRange = (min: number, max: number) =>
    z
      .number({ error: t('nodesWorkloads.builderLimits.validation.number') })
      .int(t('nodesWorkloads.builderLimits.validation.integer'))
      .min(min, t('nodesWorkloads.builderLimits.validation.min', { min }))
      .max(max, t('nodesWorkloads.builderLimits.validation.max', { max }))

  return z.object({
    concurrency: integerInRange(1, 32),
    queue_wait_seconds: integerInRange(1, 1800),
    build_timeout_seconds: integerInRange(1, 14400),
  })
}

type LimitsFormValues = z.infer<ReturnType<typeof createLimitsSchema>>

/** 300 → "5 min" / "5 分钟", 5400 → "1 h 30 min" / "1 小时 30 分钟". */
function formatDuration(seconds: number, t: TranslateFn): string {
  if (seconds < 60) {
    return t('nodesWorkloads.builderLimits.duration.seconds', {
      count: seconds,
    })
  }
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) {
    return t('nodesWorkloads.builderLimits.duration.minutes', {
      count: minutes,
    })
  }
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest
    ? t('nodesWorkloads.builderLimits.duration.hoursMinutes', {
        hours,
        minutes: rest,
      })
    : t('nodesWorkloads.builderLimits.duration.hours', { hours })
}

export function BuilderLimitsPanel({ node }: { node: NodeInfoResponse }) {
  const { t, locale, tPlural } = useI18n()
  // The server's defaults, for fields an older control plane leaves out.
  const limits = {
    concurrency: node.build_limits.concurrency ?? 1,
    queue_wait_seconds: node.build_limits.queue_wait_seconds ?? 300,
    build_timeout_seconds: node.build_limits.build_timeout_seconds ?? 1800,
  }
  const resolver = useMemo(() => zodResolver(createLimitsSchema(t)), [t])
  const form = useForm<LimitsFormValues>({
    resolver,
    defaultValues: limits,
  })

  // Re-translate active client-side validation errors on live locale switch
  // without resetting dirty drafts, touching server/manual errors, or moving
  // `baseRevision`.
  const prevLocaleRef = useRef(locale)
  useEffect(() => {
    if (prevLocaleRef.current === locale) return
    prevLocaleRef.current = locale
    const clientErrorFields = (
      Object.entries(form.formState.errors) as Array<
        [keyof LimitsFormValues, { type?: string } | undefined]
      >
    )
      .filter(
        ([, err]) => err && err.type !== 'server' && err.type !== 'manual'
      )
      .map(([key]) => key)
    if (clientErrorFields.length > 0) {
      void form.trigger(clientErrorFields)
    }
  }, [locale, form])

  // The revision of the limits the form holds. It moves only when the form
  // takes new values (load, "Load latest", a save), never with a background
  // refetch of the node: sending a newer revision than the form was based on
  // would let this save revert another admin's without a conflict.
  const [baseRevision, setBaseRevision] = useState(node.build_limits_revision)
  const queryClient = useQueryClient()
  const nodeQueryKey = adminGetNodeOptions({
    path: { node_id: node.id },
  }).queryKey
  const update = useMutation({
    ...adminSetNodeBuildLimitsMutation(),
    onSuccess: async (saved) => {
      toast.success(t('nodesWorkloads.builderLimits.savedToast'))
      setBaseRevision(saved.revision)
      form.reset({
        concurrency: saved.concurrency,
        queue_wait_seconds: saved.queue_wait_seconds,
        build_timeout_seconds: saved.build_timeout_seconds,
      })
      await queryClient.invalidateQueries({ queryKey: nodeQueryKey })
    },
    onError: (error) => {
      // Fetch what the other save stored, so "Load latest" can show it.
      if (isStaleRevision(error))
        void queryClient.invalidateQueries({ queryKey: nodeQueryKey })
    },
  })
  const stale = update.isError && isStaleRevision(update.error)
  const dirty = form.formState.isDirty
  return (
    <Card className="shadow-none">
      <CardContent className="space-y-4 p-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Hammer className="h-4 w-4" />{' '}
            {t('nodesWorkloads.builderLimits.title')}
          </div>
          <p className="text-sm text-muted-foreground">
            {tPlural(
              limits.concurrency,
              'nodesWorkloads.builderLimits.summary.one',
              'nodesWorkloads.builderLimits.summary.other',
              {
                queueWait: formatDuration(limits.queue_wait_seconds, t),
                buildTimeout: formatDuration(limits.build_timeout_seconds, t),
              }
            )}
          </p>
        </div>

        <form
          className="space-y-4"
          noValidate
          onSubmit={form.handleSubmit((next) => {
            if (!update.isPending)
              update.mutate({
                path: { node_id: node.id },
                // The limits this form was loaded with: the save is refused
                // if someone else saved since, instead of reverting them.
                body: {
                  ...next,
                  expected_revision: baseRevision,
                },
              })
          })}
        >
          <div className="grid gap-4 md:grid-cols-3">
            {(
              [
                [
                  'concurrency',
                  t('nodesWorkloads.builderLimits.field.concurrency'),
                  1,
                  32,
                ],
                [
                  'queue_wait_seconds',
                  t('nodesWorkloads.builderLimits.field.queueWait'),
                  1,
                  1800,
                ],
                [
                  'build_timeout_seconds',
                  t('nodesWorkloads.builderLimits.field.buildTimeout'),
                  1,
                  14400,
                ],
              ] as const
            ).map(([key, label, min, max]) => (
              <Field
                key={key}
                label={label}
                description={`${min}–${max}`}
                error={form.formState.errors[key]?.message}
              >
                {(props) => (
                  <Input
                    {...props}
                    readOnly={update.isPending}
                    {...form.register(key, { valueAsNumber: true })}
                    required
                    type="number"
                    min={min}
                    max={max}
                    step={1}
                  />
                )}
              </Field>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {t('nodesWorkloads.builderLimits.hint')}
          </p>
          {update.isError && (
            <p role="alert" className="text-sm text-destructive">
              {stale
                ? t('nodesWorkloads.builderLimits.staleRevision')
                : problemDetail(
                    update.error,
                    t('nodesWorkloads.builderLimits.saveErrorFallback')
                  )}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              disabled={!dirty}
              busy={update.isPending}
              busyLabel={t('nodesWorkloads.builderLimits.saving')}
            >
              {t('nodesWorkloads.builderLimits.saveButton')}
            </Button>
            {(dirty || stale) && !update.isPending && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  update.reset()
                  setBaseRevision(node.build_limits_revision)
                  form.reset(limits)
                }}
              >
                {stale
                  ? t('nodesWorkloads.builderLimits.loadLatest')
                  : t('nodesWorkloads.builderLimits.reset')}
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
