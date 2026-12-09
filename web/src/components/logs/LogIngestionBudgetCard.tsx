// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * LogIngestionBudgetCard — a project's or managed service's own container
 * log ingestion budget, overriding the platform one from Settings →
 * Monitoring. Blank inherits the platform budget; 0 lifts the limit.
 */

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Button, Field, FormErrors } from '@temps-sdk/ds'
import { useLogIngestBudget } from '@/hooks/useGlobalLogs'
import { useI18n, type TranslateFn } from '@/i18n'
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import {
  MAX_KIB_PER_SEC,
  MAX_LINES_PER_SEC,
  budgetInputValue,
  parseBudget,
} from './log-ingestion-budget'

function createLogIngestionBudgetSchema(t: TranslateFn) {
  const field = (max: number) =>
    z.string().refine((raw) => parseBudget(raw, max) !== undefined, {
      message: t('projectLogBudget.rangeError', { max: max.toLocaleString() }),
    })

  return z.object({
    lines: field(MAX_LINES_PER_SEC),
    kib: field(MAX_KIB_PER_SEC),
  })
}

type FormValues = z.infer<ReturnType<typeof createLogIngestionBudgetSchema>>

const BUDGET_FIELDS = ['lines', 'kib'] as const

function describeLocalizedBudget(
  value: number | null | undefined,
  platform: number | undefined,
  unit: string,
  t: TranslateFn
): string {
  if (value == null) {
    if (platform === undefined) return t('projectLogBudget.platformDefault')
    return platform === 0
      ? t('projectLogBudget.platformDefaultUnlimited')
      : t('projectLogBudget.platformDefaultValue', {
          value: platform.toLocaleString(),
          unit,
        })
  }
  if (value === 0) return t('projectLogBudget.unlimited')
  return t('projectLogBudget.ownBudget', {
    value: value.toLocaleString(),
    unit,
  })
}

export interface LogIngestionBudget {
  lines: number | null
  kib: number | null
}

interface LogIngestionBudgetCardProps {
  /** Who the budget is for, in the copy: "project" or "service". */
  scope: 'project' | 'service'
  /** Saved override; `undefined` while it loads. */
  value: { lines?: number | null; kib?: number | null } | undefined
  onSave: (budget: LogIngestionBudget) => Promise<unknown>
  isSaving: boolean
}

export function LogIngestionBudgetCard({
  scope,
  value,
  onSave,
  isSaving,
}: LogIngestionBudgetCardProps) {
  const { t, locale } = useI18n()
  // The platform budget, for the "blank = platform default" hints.
  const platform = useLogIngestBudget()
  const resolver = useMemo(
    () => zodResolver(createLogIngestionBudgetSchema(t)),
    [t]
  )
  const formValues = useMemo(
    () => ({
      lines: budgetInputValue(value?.lines),
      kib: budgetInputValue(value?.kib),
    }),
    [value?.lines, value?.kib]
  )
  const form = useForm<FormValues>({
    resolver,
    values: formValues,
    // A refetch of the saved budget (after a save, or any other refresh of
    // the parent's query) must not wipe a field the user is still editing.
    resetOptions: { keepDirtyValues: true },
  })
  const { errors, isDirty } = form.formState
  const errorsRef = useRef(errors)
  useEffect(() => {
    errorsRef.current = errors
  })
  useEffect(() => {
    const clientFields: Array<keyof FormValues> = []
    for (const key of BUDGET_FIELDS) {
      const err = errorsRef.current[key]
      if (err && err.type !== 'server' && err.type !== 'manual') {
        clientFields.push(key)
      }
    }
    if (clientFields.length > 0) {
      void form.trigger(clientFields)
    }
  }, [locale, form])

  const handleSave = async (values: FormValues) => {
    try {
      await onSave({
        lines: parseBudget(values.lines, MAX_LINES_PER_SEC) ?? null,
        kib: parseBudget(values.kib, MAX_KIB_PER_SEC) ?? null,
      })
    } catch {
      // The error is surfaced by the caller's toast; swallowing it here keeps
      // react-hook-form from rethrowing it as an unhandled rejection. The
      // fields stay dirty, so the user's values are kept for a retry.
      return
    }
    // Saved: the submitted values are now the baseline, so the fields stop
    // counting as edited and a later refresh of the saved budget shows.
    // `keepDirtyValues: false` because react-hook-form merges `resetOptions`
    // into every reset, which would otherwise keep them dirty.
    form.reset(values, { keepDirtyValues: false })
  }

  const settingsHref =
    platform.data?.setup_path ??
    '/settings/metrics-monitoring#container-log-ingest-budget'
  const platformKib = platform.data
    ? Math.round(platform.data.bytes_per_sec / 1024)
    : undefined

  return (
    <form onSubmit={form.handleSubmit(handleSave)} noValidate>
      <Card>
        <CardHeader>
          <CardTitle>{t('projectLogBudget.title')}</CardTitle>
          <CardDescription>
            {scope === 'project'
              ? t('projectLogBudget.descriptionProject')
              : t('projectLogBudget.descriptionService')}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {value === undefined ? (
            <div className="grid gap-4 md:grid-cols-2">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <BudgetField
                form={form}
                name="lines"
                label={t('projectLogBudget.linesLabel')}
                max={MAX_LINES_PER_SEC}
                platform={platform.data?.lines_per_sec}
                unit={t('projectLogBudget.unitLines')}
                readOnly={isSaving}
                t={t}
              />
              <BudgetField
                form={form}
                name="kib"
                label={t('projectLogBudget.kibLabel')}
                max={MAX_KIB_PER_SEC}
                platform={platformKib}
                unit={t('projectLogBudget.unitKib')}
                readOnly={isSaving}
                t={t}
              />
            </div>
          )}
          <FormErrors
            errors={{
              [t('projectLogBudget.linesLabel')]: errors.lines?.message,
              [t('projectLogBudget.kibLabel')]: errors.kib?.message,
            }}
          />
        </CardContent>
        <CardFooter>
          <p>
            {t('projectLogBudget.footerBefore')}{' '}
            <Link to={settingsHref} className="underline">
              {t('projectLogBudget.platformBudgetLink')}
            </Link>
            {t('projectLogBudget.footerAfter')}
          </p>
          <Button
            type="submit"
            size="sm"
            disabled={value === undefined || !isDirty}
            busy={isSaving}
            busyLabel={t('projectLogBudget.saving')}
          >
            {t('common.save')}
          </Button>
        </CardFooter>
      </Card>
    </form>
  )
}

function BudgetField({
  form,
  name,
  label,
  max,
  platform,
  unit,
  readOnly,
  t,
}: {
  form: ReturnType<typeof useForm<FormValues>>
  name: keyof FormValues
  label: string
  max: number
  platform: number | undefined
  unit: string
  readOnly: boolean
  t: TranslateFn
}) {
  const raw = form.watch(name)
  return (
    <Field
      label={label}
      optional
      description={describeLocalizedBudget(
        parseBudget(raw, max),
        platform,
        unit,
        t
      )}
      error={form.formState.errors[name]?.message}
    >
      {(props) => (
        <Input
          {...props}
          type="number"
          inputMode="numeric"
          min={0}
          max={max}
          step={1}
          readOnly={readOnly}
          placeholder={describeLocalizedBudget(null, platform, unit, t)}
          {...form.register(name)}
        />
      )}
    </Field>
  )
}
