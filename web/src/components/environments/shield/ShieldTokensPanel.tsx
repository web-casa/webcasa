// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  createShieldTokenMutation,
  listShieldTokensOptions,
  listShieldTokensQueryKey,
  revokeShieldTokenMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type { ShieldTokenResponse } from '@/api/client/types.gen'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ReadFailure } from '@/components/ui/read-failure'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { TimeAgo } from '@/components/utils/TimeAgo'
import { useI18n, type TranslateFn } from '@/i18n'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Loader2, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Controller,
  useForm,
  type FieldValues,
  type Path,
} from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import type { ShieldEnvironmentPath } from './EnvironmentShieldView'
import { ShieldSection } from './ShieldSection'

function createTokenSchema(t: TranslateFn) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, t('envShield.tokens.validation.nameRequired'))
      .max(128, t('envShield.tokens.validation.nameMax')),
    project_wide: z.boolean(),
  })
}

type TokenForm = z.infer<ReturnType<typeof createTokenSchema>>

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

export function ShieldTokensPanel({
  path,
  environmentName,
}: {
  path: ShieldEnvironmentPath
  environmentName: string
}) {
  const { t, locale } = useI18n()
  const queryClient = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  // The minted token, shown once in the dialog and dropped when it closes.
  const [secret, setSecret] = useState<string | null>(null)
  const [projectWide, setProjectWide] = useState(false)
  const [revokeTarget, setRevokeTarget] = useState<ShieldTokenResponse | null>(
    null
  )

  const tokens = useQuery({ ...listShieldTokensOptions({ path }) })
  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: listShieldTokensQueryKey({ path }),
    })

  const tokenSchema = useMemo(() => createTokenSchema(t), [t])
  const resolver = useMemo(() => zodResolver(tokenSchema), [tokenSchema])
  const form = useForm<TokenForm>({
    resolver,
    defaultValues: { name: '', project_wide: false },
  })

  const prevLocaleRef = useRef(locale)
  useEffect(() => {
    if (prevLocaleRef.current === locale) return
    prevLocaleRef.current = locale
    const paths = collectClientErrorPaths<TokenForm>(form.formState.errors)
    if (paths.length > 0) {
      void form.trigger(paths)
    }
  }, [locale, form])

  const create = useMutation({
    ...createShieldTokenMutation(),
    meta: { errorTitle: t('envShield.tokens.createErrorTitle') },
    onSuccess: (created) => {
      setSecret(created.secret)
      setProjectWide(created.scope === 'project')
      form.reset({ name: '', project_wide: false })
      toast.success(t('envShield.tokens.createSuccessToast'))
      void invalidate()
    },
  })

  const revoke = useMutation({
    ...revokeShieldTokenMutation(),
    meta: { errorTitle: t('envShield.tokens.revokeErrorTitle') },
    onSuccess: () => {
      toast.success(t('envShield.tokens.revokeSuccessToast'))
      setRevokeTarget(null)
      void invalidate()
    },
  })

  const openCreate = () => {
    setSecret(null)
    form.reset({ name: '', project_wide: false })
    setCreateOpen(true)
  }

  const closeCreate = (open: boolean) => {
    if (create.isPending) return
    setCreateOpen(open)
    if (!open) setSecret(null)
  }

  const rows = tokens.data ?? []
  const createButton = (
    <Button type="button" size="sm" onClick={openCreate}>
      <Plus className="mr-2 h-4 w-4" />
      {t('envShield.tokens.createButton')}
    </Button>
  )

  return (
    <ShieldSection
      id="shield-tokens"
      title={t('envShield.tokens.title')}
      description={t('envShield.tokens.description')}
      actions={rows.length > 0 ? createButton : undefined}
    >
      {tokens.error && (
        <div className="p-4">
          <ReadFailure
            resource={t('envShield.tokens.resource')}
            error={tokens.error}
            cached={tokens.data !== undefined}
            onRetry={() => tokens.refetch()}
            retrying={tokens.isFetching}
            embedded
          />
        </div>
      )}
      {tokens.data === undefined ? (
        tokens.error ? null : (
          <div
            role="status"
            aria-label={t('envShield.tokens.loadingAria')}
            className="space-y-2 p-4"
          >
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        )
      ) : rows.length === 0 ? (
        <EmptyState
          size="compact"
          icon={KeyRound}
          title={t('envShield.tokens.emptyTitle')}
          description={t('envShield.tokens.emptyDescription')}
          action={createButton}
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('envShield.tokens.colName')}</TableHead>
              <TableHead>{t('envShield.tokens.colScope')}</TableHead>
              <TableHead className="hidden md:table-cell">
                {t('envShield.tokens.colCreated')}
              </TableHead>
              <TableHead className="hidden md:table-cell">
                {t('envShield.tokens.colLastUsed')}
              </TableHead>
              <TableHead className="text-right">
                {t('envShield.tokens.colActions')}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((token) => (
              <TableRow key={token.id}>
                <TableCell className="font-medium">{token.name}</TableCell>
                <TableCell>
                  <Badge variant="neutral-subtle">
                    {token.scope === 'project'
                      ? t('envShield.tokens.scopeAll')
                      : t('envShield.tokens.scopeEnvironment')}
                  </Badge>
                </TableCell>
                <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                  <TimeAgo date={token.created_at} />
                </TableCell>
                <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                  {token.last_used_at ? (
                    <TimeAgo date={token.last_used_at} />
                  ) : (
                    t('envShield.tokens.neverUsed')
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label={t('envShield.tokens.revokeAria', {
                      name: token.name,
                    })}
                    onClick={() => setRevokeTarget(token)}
                  >
                    <Trash2 className="h-4 w-4" />
                    <span className="ml-1 max-sm:sr-only">
                      {t('envShield.tokens.revokeButton')}
                    </span>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={createOpen} onOpenChange={closeCreate}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {secret
                ? t('envShield.tokens.dialog.revealTitle')
                : t('envShield.tokens.dialog.createTitle')}
            </DialogTitle>
            <DialogDescription>
              {secret
                ? t('envShield.tokens.dialog.revealDescription')
                : t('envShield.tokens.dialog.createDescription', {
                    environment: environmentName,
                  })}
            </DialogDescription>
          </DialogHeader>
          {secret ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 rounded-md border bg-muted/40 p-3">
                <code className="min-w-0 flex-1 break-all font-mono text-xs">
                  {secret}
                </code>
                <CopyButton
                  value={secret}
                  label={t('envShield.tokens.dialog.copyTokenLabel')}
                />
              </div>
              <div className="space-y-2 text-sm">
                <p className="font-medium">
                  {t('envShield.tokens.dialog.howToUseTitle')}
                </p>
                <p className="text-muted-foreground">
                  {t('envShield.tokens.dialog.howToUsePrefix')}{' '}
                  <code>X-Temps-Shield-Token</code>{' '}
                  {t('envShield.tokens.dialog.howToUseSuffix')}
                </p>
                <div className="flex items-start gap-2 rounded-md border bg-muted/40 p-3">
                  <code className="min-w-0 flex-1 whitespace-pre-wrap break-all font-mono text-xs">
                    {curlExample(secret)}
                  </code>
                  <CopyButton
                    value={curlExample(secret)}
                    label={t('envShield.tokens.dialog.copyExampleLabel')}
                  />
                </div>
                <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                  <li>
                    {projectWide
                      ? t('envShield.tokens.dialog.bulletScopeAll')
                      : t('envShield.tokens.dialog.bulletScopeEnv', {
                          environment: environmentName,
                        })}
                  </li>
                  <li>{t('envShield.tokens.dialog.bulletKeepSecret')}</li>
                </ul>
              </div>
              <DialogFooter>
                <Button type="button" onClick={() => closeCreate(false)}>
                  {t('envShield.tokens.dialog.savedButton')}
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <form
              noValidate
              className="space-y-4"
              onSubmit={form.handleSubmit((values) =>
                create.mutate({ path, body: values })
              )}
            >
              <div className="space-y-2">
                <Label htmlFor="shield-token-name">
                  {t('envShield.tokens.colName')}
                </Label>
                <Input
                  id="shield-token-name"
                  placeholder={t('envShield.tokens.dialog.namePlaceholder')}
                  autoComplete="off"
                  aria-invalid={form.formState.errors.name ? 'true' : undefined}
                  aria-describedby={
                    form.formState.errors.name
                      ? 'shield-token-name-error'
                      : undefined
                  }
                  {...form.register('name')}
                />
                {form.formState.errors.name && (
                  <p
                    id="shield-token-name-error"
                    className="text-sm text-destructive"
                  >
                    {form.formState.errors.name.message}
                  </p>
                )}
              </div>
              <Controller
                control={form.control}
                name="project_wide"
                render={({ field }) => (
                  <div className="flex items-start gap-3">
                    <Checkbox
                      id="shield-token-project-wide"
                      checked={field.value}
                      onCheckedChange={(value) =>
                        field.onChange(value === true)
                      }
                    />
                    <div className="space-y-0.5">
                      <Label htmlFor="shield-token-project-wide">
                        {t('envShield.tokens.dialog.projectWideLabel')}
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        {t('envShield.tokens.dialog.projectWideHint', {
                          environment: environmentName,
                        })}
                      </p>
                    </div>
                  </div>
                )}
              />
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => closeCreate(false)}
                  disabled={create.isPending}
                >
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={create.isPending}>
                  {create.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {t('envShield.tokens.createButton')}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={revokeTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null)
        }}
        resourceType={t('envShield.tokens.confirm.resourceType')}
        resourceName={revokeTarget?.name ?? ''}
        verb={t('envShield.tokens.revokeButton')}
        consequences={t('envShield.tokens.confirm.consequences')}
        isPending={revoke.isPending}
        onConfirm={() => {
          if (!revokeTarget) return
          revoke.mutate({ path: { ...path, token_id: revokeTarget.id } })
        }}
      />
    </ShieldSection>
  )
}

/** A request that carries `token`, for the dialog to show. */
function curlExample(token: string) {
  return `curl -H "X-Temps-Shield-Token: ${token}" https://your-app.example.com/`
}
