// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { lookupShieldClientOptions } from '@/api/client/@tanstack/react-query.gen'
import type { ShieldLookupResponse } from '@/api/client/types.gen'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ReadFailure } from '@/components/ui/read-failure'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n, type TranslateFn } from '@/i18n'
import { ipDetailPath } from '@/lib/ip-detail'
import {
  shieldModeLabel,
  shieldVerdictBadge,
  shieldVerdictBadgeLabel,
} from '@/lib/shield'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { Loader2, Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm, type FieldValues, type Path } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import type { ShieldEnvironmentPath } from './EnvironmentShieldView'
import { ShieldSection } from './ShieldSection'

function createLookupSchema(t: TranslateFn) {
  return z
    .object({
      ip: z.string().trim(),
      ja4: z.string().trim(),
    })
    .refine((value) => value.ip !== '' || value.ja4 !== '', {
      message: t('envShield.lookup.validation.required'),
      path: ['ip'],
    })
}

type LookupForm = z.infer<ReturnType<typeof createLookupSchema>>

/** Collect dot-paths of active client-side errors (skipping server/manual). */
function collectClientErrorPaths<T extends FieldValues>(
  errorObj: unknown,
  prefix = ''
): Path<T>[] {
  if (!errorObj || typeof errorObj !== 'object') return []
  const record = errorObj as Record<string, unknown>
  if (typeof record.type === 'string') {
    if (prefix && record.type !== 'server' && record.type !== 'manual') {
      return [prefix as Path<T>]
    }
    return []
  }
  const paths: Path<T>[] = []
  for (const [key, value] of Object.entries(record)) {
    if (!value || key === 'ref') continue
    const next = prefix ? `${prefix}.${key}` : key
    paths.push(...collectClientErrorPaths<T>(value, next))
  }
  return paths
}

export function ShieldLookupPanel({ path }: { path: ShieldEnvironmentPath }) {
  const { t, locale } = useI18n()
  // What was last submitted; the query runs only for a submitted lookup.
  const [submitted, setSubmitted] = useState<LookupForm | null>(null)
  const lookupSchema = useMemo(() => createLookupSchema(t), [t])
  const resolver = useMemo(() => zodResolver(lookupSchema), [lookupSchema])
  const form = useForm<LookupForm>({
    resolver,
    defaultValues: { ip: '', ja4: '' },
  })
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = form

  const prevLocaleRef = useRef(locale)
  useEffect(() => {
    if (prevLocaleRef.current === locale) return
    prevLocaleRef.current = locale
    const paths = collectClientErrorPaths<LookupForm>(form.formState.errors)
    if (paths.length > 0) {
      void form.trigger(paths)
    }
  }, [locale, form])

  const lookup = useQuery({
    ...lookupShieldClientOptions({
      path,
      query: {
        ip: submitted?.ip || undefined,
        ja4: submitted?.ja4 || undefined,
      },
    }),
    enabled: submitted !== null,
    // A lookup answers for the snapshot of the moment; keep it as asked.
    staleTime: 30_000,
  })

  return (
    <ShieldSection
      id="shield-lookup"
      title={t('envShield.lookup.title')}
      description={t('envShield.lookup.description')}
    >
      <form
        onSubmit={handleSubmit((values) => {
          // The same lookup again asks again: an operator entry changed
          // below should show in the answer.
          if (
            submitted &&
            submitted.ip === values.ip &&
            submitted.ja4 === values.ja4
          ) {
            void lookup.refetch()
          } else {
            setSubmitted(values)
          }
        })}
        className="grid gap-4 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end"
        noValidate
      >
        <div className="min-w-0 space-y-2">
          <Label htmlFor="shield-lookup-ip">
            {t('envShield.lookup.addressLabel')}
          </Label>
          <Input
            id="shield-lookup-ip"
            placeholder="203.0.113.7"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={errors.ip ? 'true' : undefined}
            aria-describedby={errors.ip ? 'shield-lookup-error' : undefined}
            {...register('ip')}
          />
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="shield-lookup-ja4">
            {t('envShield.lookup.ja4Label')}
          </Label>
          <Input
            id="shield-lookup-ja4"
            placeholder="t13d1516h2_8daaf6152771_02713d6af862"
            autoComplete="off"
            spellCheck={false}
            className="font-mono"
            {...register('ja4')}
          />
        </div>
        <Button type="submit" disabled={lookup.isFetching}>
          {lookup.isFetching ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Search className="mr-2 h-4 w-4" />
          )}
          {t('envShield.lookup.submit')}
        </Button>
        {errors.ip && (
          <p
            id="shield-lookup-error"
            role="alert"
            className="text-sm text-destructive md:col-span-3"
          >
            {errors.ip.message}
          </p>
        )}
      </form>
      {submitted !== null && (
        <div className="border-t p-4">
          {lookup.error ? (
            <ReadFailure
              resource={t('envShield.lookup.resource')}
              error={lookup.error}
              onRetry={() => lookup.refetch()}
              retrying={lookup.isFetching}
              embedded
            />
          ) : lookup.data ? (
            <LookupResult result={lookup.data} />
          ) : (
            <div
              role="status"
              aria-label={t('envShield.lookup.loadingAria')}
              className="space-y-2"
            >
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-72 max-w-full" />
            </div>
          )}
        </div>
      )}
    </ShieldSection>
  )
}

function LookupResult({ result }: { result: ShieldLookupResponse }) {
  const { t, locale } = useI18n()
  const modeDisplay =
    locale === 'en'
      ? shieldModeLabel(result.mode, t).toLowerCase()
      : shieldModeLabel(result.mode, t)
  return (
    <div className="space-y-3" aria-live="polite">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium break-all">
          {result.ip ? (
            <Link
              to={ipDetailPath(result.ip)}
              className="underline-offset-4 hover:underline"
            >
              {result.ip}
            </Link>
          ) : null}
          {result.ip && result.ja4
            ? ` ${t('envShield.lookup.withConnector')} `
            : null}
          {result.ja4}
        </span>
        <Badge
          variant={shieldVerdictBadge(result.allowed ? 'allow' : result.action)}
        >
          {shieldVerdictBadgeLabel(
            result.allowed ? 'allowed' : result.action,
            t
          )}
        </Badge>
      </div>
      <p className="text-sm text-muted-foreground">
        {result.allowed
          ? t('envShield.lookup.explanationAllowed')
          : result.action === 'pass'
            ? t('envShield.lookup.explanationPass')
            : result.enforced
              ? t('envShield.lookup.explanationEnforced', { mode: modeDisplay })
              : t('envShield.lookup.explanationRecorded', {
                  mode: modeDisplay,
                })}
      </p>
      {result.reasons.length > 0 && (
        <div>
          <h3 className="text-sm font-medium">
            {t('envShield.lookup.whyHeading')}
          </h3>
          <ul className="mt-1 space-y-1">
            {result.reasons.map((reason) => (
              <li key={reason} className="font-mono text-xs break-all">
                {reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        {result.snapshot_revision == null
          ? t('envShield.lookup.noSnapshot')
          : t('envShield.lookup.snapshotRevision', {
              revision: result.snapshot_revision,
            })}
      </p>
    </div>
  )
}
