// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

// How long a worker keeps serving public traffic without the control plane
// (ADR-080 D7, ADR-119 D4). Part of WorkerIngressCard.

import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { useForm, useWatch, type FieldValues, type Path } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import {
  adminGetNodeOptions,
  adminGetNodePublicIngressSettingsOptions,
  adminListNodesOptions,
  adminUpdateNodePublicIngressLeaseMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type { PublicIngressSettings } from '@/api/client/types.gen'
import { Button } from '@/components/ui/button'
import { ChoiceList } from '@/components/ui/choice-list'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { useI18n, type TranslateFn } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import {
  type LeaseChoice,
  formatLeaseDuration,
  getLocalizedLeaseChoices,
  leaseChoiceOf,
  leaseSecsOf,
} from '@/lib/ingress-lease'

function createLeaseSchema(t: TranslateFn) {
  return z.object({
    choice: z.custom<LeaseChoice>(
      (v) => typeof v === 'string' && (v === 'default' || /^\d+$/.test(v)),
      t('nodesIngress.lease.validationRequired')
    ),
  })
}

type Draft = { choice: LeaseChoice }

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

export function WorkerIngressLease({
  nodeId,
  settings,
}: {
  nodeId: number
  settings: PublicIngressSettings
}) {
  const { t, locale } = useI18n()
  const queryClient = useQueryClient()
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  const schema = useMemo(() => createLeaseSchema(t), [t])
  const resolver = useMemo(() => zodResolver(schema), [schema])
  const saved = leaseChoiceOf(settings.lease_secs, settings.default_lease_secs)
  // Sync with the server's saved lease only — never reset on locale switches.
  const values = useMemo(() => ({ choice: saved }), [saved])
  const form = useForm<Draft>({
    resolver,
    defaultValues: values,
    values,
  })
  const prevLocaleRef = useRef(locale)
  useEffect(() => {
    if (prevLocaleRef.current === locale) return
    prevLocaleRef.current = locale
    const paths = collectClientErrorPaths<Draft>(form.formState.errors)
    if (paths.length > 0) {
      void form.trigger(paths)
    }
  }, [locale, form])
  const choice = useWatch({ control: form.control, name: 'choice' })
  const choices = useMemo(
    () =>
      getLocalizedLeaseChoices(
        settings.lease_secs,
        settings.default_lease_secs,
        t,
        locale
      ),
    [settings.lease_secs, settings.default_lease_secs, t, locale]
  )

  const update = useMutation({
    ...adminUpdateNodePublicIngressLeaseMutation(),
    onSuccess: async (next) => {
      toast.success(
        t('nodesIngress.lease.saveSuccess', {
          duration: formatLeaseDuration(next.effective_lease_secs, t, locale),
        })
      )
      queryClient.setQueryData(
        adminGetNodePublicIngressSettingsOptions({ path: { node_id: nodeId } })
          .queryKey,
        next
      )
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: adminGetNodeOptions({ path: { node_id: nodeId } }).queryKey,
        }),
        queryClient.invalidateQueries({
          queryKey: adminListNodesOptions().queryKey,
        }),
      ])
    },
    onError: (error, variables) => {
      if (handleSensitiveActionError(error, () => update.mutate(variables)))
        return
      toast.error(t('nodesIngress.lease.saveErrorTitle'), {
        description: problemDetail(
          error,
          t('nodesIngress.common.checkPermissionsRetry')
        ),
      })
    },
  })

  const save = form.handleSubmit(({ choice }) =>
    update.mutate({
      path: { node_id: nodeId },
      body: { lease_secs: leaseSecsOf(choice) },
    })
  )

  return (
    <section
      id="ingress-lease"
      className="space-y-3 border-t pt-4"
      aria-labelledby={`ingress-lease-${nodeId}`}
    >
      <div className="space-y-0.5">
        <h3 id={`ingress-lease-${nodeId}`} className="text-sm font-medium">
          {t('nodesIngress.lease.heading')}
        </h3>
        <p className="text-sm text-muted-foreground">
          {t('nodesIngress.lease.description')}
        </p>
      </div>
      <form onSubmit={save} className="space-y-3">
        <ChoiceList
          label={t('nodesIngress.lease.heading')}
          value={choice}
          onValueChange={(next) =>
            form.setValue('choice', next, { shouldDirty: true })
          }
          choices={choices}
          disabled={update.isPending}
        />
        {form.formState.errors.choice?.message && (
          <p className="text-sm font-medium text-destructive" role="alert">
            {form.formState.errors.choice.message}
          </p>
        )}
        <Button
          type="submit"
          size="sm"
          disabled={choice === saved || update.isPending}
        >
          {update.isPending && (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          )}
          {t('nodesIngress.common.save')}
        </Button>
      </form>
      {verificationDialog}
    </section>
  )
}
