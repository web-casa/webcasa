// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  createEnvironmentVariable,
  deleteEnvironmentVariable,
  updateEnvironmentVariable,
  type EnvironmentResponse,
  type EnvironmentVariableResponse,
} from '@/api/client'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { CopyButton } from '@/components/ui/copy-button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { useI18n } from '@/i18n'
import { getEnvVarValue } from '@/lib/resolved-env-vars'
import {
  applyRawEnvChanges,
  mapWithConcurrency,
  parseEnvText,
  planRawEnvChanges,
  rawEditorVariables,
  rawEnvChangeKey,
  rawEnvRemovals,
  serializeEnvText,
  summarizeKeys,
  type RawEnvChange,
} from '@/lib/raw-env-editor'
import type { VariableChangeScope } from '@/lib/variable-change-redeploy'
import { extractProblemDetails, getErrorMessage } from '@/utils/errorHandling'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

/** Parallel reveals; each one is a separate audited request. */
const REVEAL_CONCURRENCY = 4

function ChangeRow({
  change,
  environmentName,
}: {
  change: RawEnvChange
  environmentName: string
}) {
  const { t } = useI18n()
  const label = {
    create: t('projectRawEnv.changeLabel.create'),
    update: t('projectRawEnv.changeLabel.update'),
    delete: t('projectRawEnv.changeLabel.delete'),
    unbind: t('projectRawEnv.changeLabel.unbind', {
      environment: environmentName,
    }),
    blocked: t('projectRawEnv.changeLabel.blocked'),
  }[change.type]
  const notes: string[] = []
  if (change.type === 'update') {
    if (change.replacesSecret)
      notes.push(t('projectRawEnv.changeNote.replacesSecret'))
    if (change.alsoAffects.length > 0)
      notes.push(
        t('projectRawEnv.changeNote.alsoAffects', {
          environments: change.alsoAffects.join(', '),
        })
      )
  }
  if (change.type === 'delete')
    notes.push(t('projectRawEnv.changeNote.deleteOnlyHere'))
  if (change.type === 'blocked') notes.push(change.reason)
  return (
    <li className="flex flex-col gap-1 border-b py-2 last:border-b-0">
      <div className="flex items-center gap-2">
        <Badge
          variant={
            change.type === 'create'
              ? 'success-subtle'
              : change.type === 'update'
                ? 'neutral-subtle'
                : change.type === 'blocked'
                  ? 'warning-subtle'
                  : 'destructive-subtle'
          }
        >
          {label}
        </Badge>
        <span className="font-mono text-sm break-all">
          {rawEnvChangeKey(change)}
        </span>
      </div>
      {notes.map((note) => (
        <p key={note} className="text-xs text-muted-foreground">
          {note}
        </p>
      ))}
    </li>
  )
}

export interface RawEnvironmentVariablesEditorProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: number
  variables: EnvironmentVariableResponse[]
  environments: EnvironmentResponse[]
  /** Environment the page is filtered to; the editor starts there. */
  initialEnvironmentId: number | null
  /** Called after changes were sent, with what to tell the user. */
  onApplied: (title: string, scope: VariableChangeScope) => void
}

/**
 * Shows one environment's variables as `.env` text and applies the edited
 * text back as individual variable changes.
 *
 * Values are read through the same audited per-variable reveal the table's
 * eye buttons use, so opening the editor is equivalent to revealing each
 * value: one audit record and one permission check per variable. Secrets are
 * never revealed and never part of the text.
 */
export function RawEnvironmentVariablesEditor({
  open,
  onOpenChange,
  projectId,
  variables,
  environments,
  initialEnvironmentId,
  onApplied,
}: RawEnvironmentVariablesEditorProps) {
  const { t, tPlural } = useI18n()
  const queryClient = useQueryClient()
  const [chosenEnvironmentId, setChosenEnvironmentId] = useState<number | null>(
    null
  )
  const [draft, setDraft] = useState<{ scope: string; text: string } | null>(
    null
  )
  const [reviewing, setReviewing] = useState(false)
  const [confirmingRemovals, setConfirmingRemovals] = useState(false)

  const environment =
    environments.find(
      (env) => env.id === (chosenEnvironmentId ?? initialEnvironmentId)
    ) ?? environments[0]

  const scoped = useMemo(
    () => (environment ? rawEditorVariables(variables, environment) : []),
    [variables, environment]
  )
  const revealable = useMemo(
    () => scoped.filter(({ variable }) => !variable.is_secret),
    [scoped]
  )
  const secrets = scoped.filter(({ variable }) => variable.is_secret)
  // Keyed by environment only: the variables list is polled, and a change to
  // it (another user, the CLI) must neither repeat these audited reveals nor
  // reset the draft. A variable added meanwhile is not in the text and is
  // left unchanged.
  const revealQueryKey = ['raw-env-editor', projectId, environment?.id ?? null]

  const reveal = useQuery({
    queryKey: revealQueryKey,
    // Closing the editor cancels the query: stop starting audited reveals
    // whose values nothing will show.
    queryFn: async ({ signal }) => {
      const values = await mapWithConcurrency(
        revealable,
        REVEAL_CONCURRENCY,
        async ({ variable }) =>
          [
            variable.id,
            await getEnvVarValue(projectId, variable.key, variable.id),
          ] as const,
        signal
      )
      return new Map<number, string>(values)
    },
    enabled: open && Boolean(environment),
    // Revealing is audited: never repeat it on focus or reconnect, and drop
    // the plaintext as soon as nothing shows it.
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

  // A refusal is about the caller's role, not a transient failure: say so
  // instead of offering a retry that is refused the same way.
  const revealForbidden =
    reveal.isError && extractProblemDetails(reveal.error)?.status === 403

  const baselineText = useMemo(
    () =>
      reveal.data
        ? serializeEnvText(
            revealable.flatMap(({ variable }) => {
              const value = reveal.data.get(variable.id)
              return value === undefined ? [] : [{ key: variable.key, value }]
            })
          )
        : '',
    [reveal.data, revealable]
  )
  const draftScope = `${environment?.id ?? 'none'}`
  const text = draft?.scope === draftScope ? draft.text : baselineText
  const parsed = useMemo(() => parseEnvText(text, t), [text, t])
  const changes = useMemo(
    () =>
      environment && reveal.data
        ? planRawEnvChanges({
            scoped,
            revealed: reveal.data,
            entries: parsed.entries,
            environment,
            t,
          })
        : [],
    [environment, reveal.data, scoped, parsed.entries, t]
  )
  const applicable = changes.filter((change) => change.type !== 'blocked')
  const removals = rawEnvRemovals(applicable)
  const removedKeys = [...removals.deleted, ...removals.unbound]

  const close = () => {
    setDraft(null)
    setReviewing(false)
    setConfirmingRemovals(false)
    setChosenEnvironmentId(null)
    queryClient.removeQueries({ queryKey: ['raw-env-editor', projectId] })
    onOpenChange(false)
  }

  const apply = useMutation({
    mutationFn: async () => {
      if (!environment) return { applied: 0, failures: [], scope: [] }
      const scope = new Set<number>([environment.id])
      const { applied, failures } = await applyRawEnvChanges(
        applicable,
        async (change) => {
          if (change.type === 'create') {
            await createEnvironmentVariable({
              path: { project_id: projectId },
              body: {
                key: change.key,
                value: change.value,
                environment_ids: [environment.id],
                include_in_preview: false,
              },
              throwOnError: true,
            })
          } else if (change.type === 'update' || change.type === 'unbind') {
            const { variable } = change
            await updateEnvironmentVariable({
              path: { project_id: projectId, var_id: variable.id },
              body: {
                key: variable.key,
                value: change.type === 'update' ? change.value : undefined,
                environment_ids:
                  change.type === 'update'
                    ? variable.environments.map((env) => env.id)
                    : change.remainingEnvironmentIds,
                include_in_preview: variable.include_in_preview,
              },
              throwOnError: true,
            })
            variable.environments.forEach((env) => scope.add(env.id))
          } else if (change.type === 'delete') {
            await deleteEnvironmentVariable({
              path: { project_id: projectId, var_id: change.variable.id },
              throwOnError: true,
            })
          }
        },
        (error) =>
          getErrorMessage(error, t('projectRawEnv.error.requestFailed')),
        t
      )
      return { applied, failures, scope: [...scope] }
    },
    onSuccess: ({ applied, failures, scope }) => {
      if (applied > 0) {
        onApplied(
          tPlural(
            applied,
            'projectRawEnv.appliedOne',
            'projectRawEnv.appliedOther',
            {
              environment:
                environment?.name ?? t('projectRawEnv.thisEnvironment'),
            }
          ),
          scope
        )
      }
      if (failures.length > 0) {
        toast.error(
          tPlural(
            failures.length,
            'projectRawEnv.failedOne',
            'projectRawEnv.failedOther'
          ),
          {
            description: failures
              .map((failure) => `${failure.key}: ${failure.message}`)
              .join('\n'),
          }
        )
        // Keep the text so the failed lines can be fixed and applied again;
        // lines that did apply plan as no-op or idempotent updates.
        setReviewing(false)
        setConfirmingRemovals(false)
        return
      }
      close()
    },
  })

  // The only path to the mutation. Removals reach it through the delete
  // confirmation; a change set without removals makes no destructive call.
  const runApply = () => apply.mutate()

  const canReview =
    Boolean(reveal.data) && parsed.errors.length === 0 && changes.length > 0

  const environmentName =
    environment?.name ?? t('projectRawEnv.thisEnvironment')

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !apply.isPending) close()
      }}
    >
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t('projectRawEnv.title')}</DialogTitle>
          <DialogDescription>
            {t('projectRawEnv.descriptionPrefix')}
            <code>KEY=value</code>
            {t('projectRawEnv.descriptionSuffix')}
          </DialogDescription>
        </DialogHeader>

        {environments.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor="raw-env-environment" className="text-sm">
              {t('projectRawEnv.environmentLabel')}
            </Label>
            <Select
              value={environment ? String(environment.id) : undefined}
              disabled={reviewing || apply.isPending}
              onValueChange={(value) => {
                setDraft(null)
                setChosenEnvironmentId(Number(value))
              }}
            >
              <SelectTrigger
                id="raw-env-environment"
                className="w-full sm:w-[220px]"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {environments.map((env) => (
                  <SelectItem key={env.id} value={String(env.id)}>
                    {env.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {reviewing ? (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              {tPlural(
                applicable.length,
                'projectRawEnv.reviewSummaryOne',
                'projectRawEnv.reviewSummaryOther',
                { environment: environmentName }
              )}
            </p>
            <ul className="max-h-[50vh] overflow-y-auto rounded-md border px-3">
              {changes.map((change) => (
                <ChangeRow
                  key={`${change.type}:${rawEnvChangeKey(change)}`}
                  change={change}
                  environmentName={environmentName}
                />
              ))}
            </ul>
          </div>
        ) : revealForbidden ? (
          <div role="alert" className="space-y-2 rounded-md border p-4 text-sm">
            <p className="font-medium">
              {t('projectRawEnv.forbiddenTitle', {
                environment: environmentName,
              })}
            </p>
            <p className="text-muted-foreground">
              {t('projectRawEnv.forbiddenPrefix')}
              <code>environments:write</code>
              {t('projectRawEnv.forbiddenOr')}
              <code>secrets:read</code>
              {t('projectRawEnv.forbiddenSuffix')}
            </p>
          </div>
        ) : reveal.isError ? (
          <div role="alert" className="space-y-3 rounded-md border p-4">
            <p className="text-sm">
              {t('projectRawEnv.loadError', {
                environment: environmentName,
                reason: getErrorMessage(
                  reveal.error,
                  t('projectRawEnv.error.requestFailedLower')
                ),
              })}
            </p>
            <Button variant="outline" onClick={() => void reveal.refetch()}>
              {t('projectRawEnv.retry')}
            </Button>
          </div>
        ) : reveal.isPending ? (
          <div
            role="status"
            aria-label={t('projectRawEnv.loadingAria')}
            className="space-y-2"
          >
            {Array.from({ length: Math.min(revealable.length || 3, 8) }).map(
              (_, index) => (
                <Skeleton key={index} className="h-5 w-full" />
              )
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <Textarea
              aria-label={t('projectRawEnv.textareaAria', {
                environment: environmentName,
              })}
              aria-invalid={parsed.errors.length > 0}
              value={text}
              onChange={(event) =>
                setDraft({ scope: draftScope, text: event.target.value })
              }
              spellCheck={false}
              placeholder={'DATABASE_URL=postgres://…\nAPI_KEY=…'}
              className="min-h-[320px] font-mono text-xs"
            />
            {parsed.errors.length > 0 && (
              <ul role="alert" className="space-y-1 text-xs text-destructive">
                {parsed.errors.slice(0, 5).map((error) => (
                  <li key={`${error.line}:${error.message}`}>
                    {t('projectRawEnv.errorLine', {
                      line: error.line,
                      message: error.message,
                    })}
                  </li>
                ))}
                {parsed.errors.length > 5 && (
                  <li>
                    {t('projectRawEnv.moreProblems', {
                      count: parsed.errors.length - 5,
                    })}
                  </li>
                )}
              </ul>
            )}
            {secrets.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {tPlural(
                  secrets.length,
                  'projectRawEnv.secretsNoticePrefixOne',
                  'projectRawEnv.secretsNoticePrefixOther'
                )}
                <span className="font-mono">
                  {secrets.map(({ variable }) => variable.key).join(', ')}
                </span>
                {t('projectRawEnv.secretsNoticeSuffix')}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {t('projectRawEnv.footerNote', { environment: environmentName })}
            </p>
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          <CopyButton
            value={text}
            label={t('projectRawEnv.copyAsEnv')}
            disabled={!reveal.data || reviewing}
            className="h-9 rounded-md border px-3"
          >
            {t('projectRawEnv.copyAsEnv')}
          </CopyButton>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            {reviewing ? (
              <>
                <Button
                  variant="outline"
                  disabled={apply.isPending}
                  onClick={() => setReviewing(false)}
                >
                  {t('projectRawEnv.backToEditor')}
                </Button>
                <Button
                  disabled={applicable.length === 0 || apply.isPending}
                  onClick={() =>
                    removedKeys.length > 0
                      ? setConfirmingRemovals(true)
                      : runApply()
                  }
                >
                  {apply.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {tPlural(
                    applicable.length,
                    'projectRawEnv.applyOne',
                    'projectRawEnv.applyOther'
                  )}
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" onClick={close}>
                  {reveal.isError
                    ? t('projectRawEnv.close')
                    : t('projectRawEnv.cancel')}
                </Button>
                {!reveal.isError && (
                  <Button
                    disabled={!canReview}
                    onClick={() => setReviewing(true)}
                  >
                    {changes.length === 0
                      ? t('projectRawEnv.noChanges')
                      : tPlural(
                          changes.length,
                          'projectRawEnv.reviewOne',
                          'projectRawEnv.reviewOther'
                        )}
                  </Button>
                )}
              </>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
      <ConfirmDeleteDialog
        open={confirmingRemovals}
        onOpenChange={setConfirmingRemovals}
        verb="Remove"
        resourceType={
          removedKeys.length === 1
            ? 'environment variable'
            : 'environment variables'
        }
        resourceName={summarizeKeys(removedKeys, 3, t)}
        consequences={
          <RemovalConsequences
            removals={removals}
            environmentName={environmentName}
          />
        }
        isPending={apply.isPending}
        onConfirm={runApply}
      />
    </Dialog>
  )
}

function RemovalConsequences({
  removals,
  environmentName,
}: {
  removals: { deleted: string[]; unbound: string[] }
  environmentName: string
}) {
  const { t } = useI18n()
  return (
    <span className="block space-y-1">
      {removals.deleted.length > 0 && (
        <span className="block">
          {t('projectRawEnv.removalDeletedPrefix', {
            environment: environmentName,
          })}
          <span className="font-mono">{removals.deleted.join(', ')}</span>
          {t('projectRawEnv.removalPeriod')}
        </span>
      )}
      {removals.unbound.length > 0 && (
        <span className="block">
          {t('projectRawEnv.removalUnboundPrefix', {
            environment: environmentName,
          })}
          <span className="font-mono">{removals.unbound.join(', ')}</span>
          {t('projectRawEnv.removalPeriod')}
        </span>
      )}
      <span className="block">{t('projectRawEnv.removalRunningNote')}</span>
    </span>
  )
}
