// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQueries, useQuery } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod/v4'
import { toast } from 'sonner'
import { KeyRound, Lock, MoreHorizontal, Plus, RefreshCw } from 'lucide-react'
import {
  createGroupEnvVarMutation,
  deleteGroupEnvVarMutation,
  getEnvironmentsOptions,
  getInheritedEnvVarsOptions,
  listGroupEnvVarsOptions,
  updateGroupEnvVarMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type { GroupEnvVarResponse, ProjectGroupResponse } from '@/api/client'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { Badge } from '@/components/ui/badge'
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useI18n, type I18nContextValue, type TranslateFn } from '@/i18n'
import { getErrorMessage } from '@/utils/errorHandling'
import { useOpenSession } from './useOpenSession'
import { useInvalidateGroups } from './useProjectGroups'

const ALL_ENVIRONMENTS = '__all__'

export function GroupVariablesPanel({
  group,
}: {
  group: ProjectGroupResponse
}) {
  const { t, tPlural } = useI18n()
  const invalidate = useInvalidateGroups()
  const [editing, setEditing] = useState<GroupEnvVarResponse | 'new' | null>(
    null
  )
  const [deleting, setDeleting] = useState<GroupEnvVarResponse | null>(null)

  const vars = useQuery({
    ...listGroupEnvVarsOptions({ path: { group_id: group.id } }),
    retry: false,
  })

  // Which services define a key themselves (and therefore ignore ours).
  const inherited = useQueries({
    queries: group.projects.map((p) => ({
      ...getInheritedEnvVarsOptions({ path: { project_id: p.id } }),
      retry: false,
    })),
  })
  const overriddenBy = useMemo(() => {
    const map = new Map<string, string[]>()
    inherited.forEach((result, index) => {
      const member = group.projects[index]
      if (!member) return
      const seen = new Set<string>()
      for (const v of result.data?.variables ?? []) {
        if (v.defined_on_project && !seen.has(v.key)) {
          seen.add(v.key)
          map.set(v.key, [...(map.get(v.key) ?? []), member.name])
        }
      }
    })
    return map
  }, [group.projects, inherited])
  // Services whose own variables could not be read: whether they override a
  // shared variable is unknown, and the rows say so.
  const uncheckedServices = inherited.filter((r) => r.isError).length
  const retryInherited = () => {
    for (const result of inherited) if (result.isError) void result.refetch()
  }

  // Scope choices: the environments the group's services actually have.
  const environments = useQueries({
    queries: group.projects.map((p) => ({
      ...getEnvironmentsOptions({ path: { project_id: p.id } }),
      retry: false,
    })),
  })
  const environmentSlugs = useMemo(() => {
    const slugs = new Set<string>(['production'])
    for (const result of environments) {
      for (const env of result.data ?? []) {
        if (!env.is_preview) slugs.add(env.slug)
      }
    }
    return [...slugs].sort()
  }, [environments])

  const remove = useMutation({
    ...deleteGroupEnvVarMutation(),
    meta: { errorTitle: t('groupVars.remove.errorTitle') },
  })

  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await remove.mutateAsync({
        path: { group_id: group.id, var_id: deleting.id },
      })
      await invalidate()
      toast.success(t('groupVars.remove.toastSuccess', { key: deleting.key }))
    } catch {
      // The app-wide mutation handler already toasts this failure.
    } finally {
      setDeleting(null)
    }
  }

  return (
    <section aria-labelledby="shared-vars" className="space-y-3">
      <div className="flex flex-col gap-3 border-b pb-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="shared-vars" className="font-semibold">
            {t('groupVars.title')}
          </h2>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {t('groupVars.description', { name: group.name })}
          </p>
        </div>
        <Button onClick={() => setEditing('new')} className="shrink-0">
          <Plus className="size-4" />
          {t('groupVars.addButton')}
        </Button>
      </div>

      {vars.isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : vars.isError ? (
        <Alert variant="destructive">
          <AlertTitle>{t('groupVars.loadErrorTitle')}</AlertTitle>
          <AlertDescription>
            <p>
              {getErrorMessage(
                vars.error,
                t('groupServices.loadErrorFallback'),
                t
              )}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => void vars.refetch()}
            >
              <RefreshCw className="size-4" />
              {t('common.retry')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (vars.data ?? []).length === 0 ? (
        <div className="rounded-xl border border-dashed px-6 py-10 text-center">
          <p className="font-medium">{t('groupVars.emptyTitle')}</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            {t('groupVars.emptyPrefix')}
            <code className="font-mono">API_BASE_URL</code>
            {t('groupVars.emptySuffix', { count: group.projects.length })}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => setEditing('new')}
          >
            <Plus className="size-4" />
            {t('groupVars.addFirstButton')}
          </Button>
        </div>
      ) : (
        <div className="divide-y rounded-lg border">
          {uncheckedServices > 0 && (
            <p className="flex flex-wrap items-center gap-2 px-3 py-2 text-xs text-destructive">
              {tPlural(
                uncheckedServices,
                'groupVars.uncheckedBanner.one',
                'groupVars.uncheckedBanner.other'
              )}
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs"
                onClick={retryInherited}
              >
                {t('common.retry')}
              </Button>
            </p>
          )}
          {(vars.data ?? []).map((v) => {
            const overrides = overriddenBy.get(v.key) ?? []
            return (
              <div key={v.id} className="flex items-center gap-3 px-3 py-2.5">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                  {v.is_secret ? (
                    <Lock className="size-4" />
                  ) : (
                    <KeyRound className="size-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-mono text-sm font-medium">
                      {v.key}
                    </span>
                    <Badge variant="secondary" className="font-normal">
                      {v.environment_slug ?? t('groupVars.allEnvironments')}
                    </Badge>
                    {v.is_secret && (
                      <Badge variant="outline" className="font-normal">
                        {t('groupVars.secretBadge')}
                      </Badge>
                    )}
                    {!v.environment_slug && v.include_in_preview && (
                      <Badge variant="outline" className="font-normal">
                        {t('groupVars.previewsBadge')}
                      </Badge>
                    )}
                  </div>
                  {!v.is_secret && (
                    <p
                      className="truncate font-mono text-xs"
                      title={v.value ?? ''}
                    >
                      {v.value ? (
                        v.value
                      ) : (
                        <span className="italic text-muted-foreground">
                          {t('groupVars.emptyValue')}
                        </span>
                      )}
                    </p>
                  )}
                  <p className="truncate text-xs text-muted-foreground">
                    {appliesTo({
                      key: v.key,
                      overrides,
                      serviceTotal: group.projects.length,
                      unchecked: uncheckedServices,
                      tPlural,
                    })}
                  </p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label={t('projectGroups.card.actionsAria', {
                        name: v.key,
                      })}
                    >
                      <MoreHorizontal className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => setEditing(v)}>
                      {t('groupVars.actions.changeValue')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-destructive"
                      onSelect={() => setDeleting(v)}
                    >
                      {t('groupSettings.services.removeButton')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )
          })}
        </div>
      )}

      <VariableDialog
        groupId={group.id}
        variable={editing}
        environmentSlugs={environmentSlugs}
        onClose={() => setEditing(null)}
      />

      <ConfirmDeleteDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
        resourceType={t('groupVars.remove.resourceType')}
        resourceName={deleting?.key ?? ''}
        verb={t('groupSettings.services.removeButton')}
        confirmLabel={t('groupVars.remove.confirmLabel')}
        consequences={t('groupVars.remove.consequences', {
          groupName: group.name,
        })}
        isPending={remove.isPending}
        onConfirm={() => void confirmDelete()}
      />
    </section>
  )
}

interface VariableDialogProps {
  groupId: number
  variable: GroupEnvVarResponse | 'new' | null
  environmentSlugs: string[]
  onClose: () => void
}

function VariableDialog({
  groupId,
  variable,
  environmentSlugs,
  onClose,
}: VariableDialogProps) {
  // The last variable opened, kept while the dialog animates closed so its
  // title does not flash "Change undefined".
  const [shown, setShown] = useState<GroupEnvVarResponse | 'new' | null>(
    variable
  )
  if (variable && variable !== shown) setShown(variable)
  // Each opening, and each different variable, remounts the form so it
  // starts from that variable's values.
  const session = useOpenSession(variable)
  return (
    <Dialog
      open={Boolean(variable)}
      onOpenChange={(open) => !open && onClose()}
    >
      <DialogContent className="sm:max-w-lg">
        <VariableForm
          key={session}
          groupId={groupId}
          variable={shown}
          environmentSlugs={environmentSlugs}
          onClose={onClose}
        />
      </DialogContent>
    </Dialog>
  )
}

function createVariableSchema(t: TranslateFn) {
  return z.object({
    key: z.string().trim().min(1, t('groupVars.form.validation.keyRequired')),
    value: z.string(),
    scope: z.string(),
    isSecret: z.boolean(),
    includeInPreview: z.boolean(),
  })
}

type VariableValues = z.infer<ReturnType<typeof createVariableSchema>>

function VariableForm({
  groupId,
  variable,
  environmentSlugs,
  onClose,
}: VariableDialogProps) {
  const { locale, t } = useI18n()
  const invalidate = useInvalidateGroups()
  const isNew = variable === 'new'
  const existing = variable && variable !== 'new' ? variable : null
  // A secret's value cannot be read back: empty means "keep it".
  const keepsSecret = Boolean(existing?.is_secret)

  const resolver = useMemo(() => zodResolver(createVariableSchema(t)), [t])

  const form = useForm<VariableValues>({
    resolver,
    defaultValues: {
      key: existing?.key ?? '',
      value: existing && !existing.is_secret ? (existing.value ?? '') : '',
      scope: existing?.environment_slug ?? ALL_ENVIRONMENTS,
      isSecret: existing?.is_secret ?? false,
      // Previews are opt-in, as for a service's own variables.
      includeInPreview: existing?.include_in_preview ?? false,
    },
  })

  const previousLocaleRef = useRef(locale)
  useEffect(() => {
    if (previousLocaleRef.current === locale) return
    previousLocaleRef.current = locale
    const clientErrorFields = (
      Object.entries(form.formState.errors) as Array<
        [keyof VariableValues | 'root', { type?: string } | undefined]
      >
    )
      .filter(
        ([field, err]) =>
          field !== 'root' &&
          err &&
          err.type !== 'server' &&
          err.type !== 'manual'
      )
      .map(([field]) => field as keyof VariableValues)
    if (clientErrorFields.length > 0) {
      void form.trigger(clientErrorFields)
    }
  }, [locale, form])

  const [key, value, scope] = useWatch({
    control: form.control,
    name: ['key', 'value', 'scope'],
  })

  const create = useMutation({ ...createGroupEnvVarMutation() })
  const update = useMutation({ ...updateGroupEnvVarMutation() })
  const [submitError, setSubmitError] = useState<unknown>(null)
  const pending = create.isPending || update.isPending

  const submit = async (values: VariableValues) => {
    setSubmitError(null)
    try {
      if (isNew) {
        await create.mutateAsync({
          path: { group_id: groupId },
          body: {
            key: values.key,
            value: values.value,
            is_secret: values.isSecret,
            environment_slug:
              values.scope === ALL_ENVIRONMENTS ? null : values.scope,
            include_in_preview: values.includeInPreview,
          },
        })
        toast.success(t('groupVars.form.toastAdded', { key: values.key }))
      } else if (existing) {
        await update.mutateAsync({
          path: { group_id: groupId, var_id: existing.id },
          body: {
            // A plain value is sent as shown, empty included; an empty secret
            // field keeps the stored secret.
            value: keepsSecret && values.value === '' ? null : values.value,
            is_secret: values.isSecret,
            include_in_preview: values.includeInPreview,
          },
        })
        toast.success(t('groupVars.form.toastUpdated', { key: existing.key }))
      }
      await invalidate()
      onClose()
    } catch (err) {
      setSubmitError(err)
    }
  }

  const rootErrorMessage =
    submitError !== null
      ? getErrorMessage(submitError, t('groupVars.form.errorFallback'), t)
      : form.formState.errors.root?.message

  return (
    <Form {...form}>
      <form
        onSubmit={(event) => void form.handleSubmit(submit)(event)}
        className="space-y-4"
      >
        <DialogHeader>
          <DialogTitle>
            {isNew
              ? t('groupVars.form.addTitle')
              : t('groupVars.form.editTitle', { key: existing?.key ?? '' })}
          </DialogTitle>
          <DialogDescription>
            {t('groupVars.form.description')}
          </DialogDescription>
        </DialogHeader>

        <FormField
          control={form.control}
          name="key"
          render={({ field }) => (
            <FormItem>
              <FormLabel htmlFor="group-var-key">
                {t('groupVars.form.keyLabel')}
              </FormLabel>
              <FormControl>
                <Input
                  {...field}
                  id="group-var-key"
                  className="font-mono"
                  placeholder="API_BASE_URL"
                  disabled={!isNew}
                  onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                  autoFocus={isNew}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="value"
          render={({ field }) => (
            <FormItem>
              <FormLabel htmlFor="group-var-value">
                {t('groupVars.form.valueLabel')}
              </FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  id="group-var-value"
                  className="font-mono"
                  rows={2}
                  placeholder={
                    keepsSecret
                      ? t('groupVars.form.keepSecretPlaceholder')
                      : 'https://api.example.com'
                  }
                  autoFocus={!isNew}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="scope"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('groupVars.form.environmentsLabel')}</FormLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={!isNew}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value={ALL_ENVIRONMENTS}>
                    {t('groupVars.allEnvironments')}
                  </SelectItem>
                  {environmentSlugs.map((slug) => (
                    <SelectItem key={slug} value={slug}>
                      {t('groupVars.form.onlyEnvironment', { slug })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!isNew && (
                <FormDescription className="text-xs">
                  {t('groupVars.form.scopeImmutableHint')}
                </FormDescription>
              )}
              <FormMessage />
            </FormItem>
          )}
        />

        {scope === ALL_ENVIRONMENTS && (
          <FormField
            control={form.control}
            name="includeInPreview"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between gap-4 space-y-0 rounded-md border px-3 py-2">
                <div>
                  <FormLabel htmlFor="group-var-preview">
                    {t('groupVars.form.includeInPreviewLabel')}
                  </FormLabel>
                  <FormDescription className="text-xs">
                    {t('groupVars.form.includeInPreviewHint')}
                  </FormDescription>
                </div>
                <FormControl>
                  <Switch
                    id="group-var-preview"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
              </FormItem>
            )}
          />
        )}

        <FormField
          control={form.control}
          name="isSecret"
          render={({ field }) => (
            <FormItem className="flex items-center justify-between gap-4 space-y-0 rounded-md border px-3 py-2">
              <div>
                <FormLabel htmlFor="group-var-secret">
                  {t('groupVars.secretBadge')}
                </FormLabel>
                <FormDescription className="text-xs">
                  {t('groupVars.form.secretHint')}
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  id="group-var-secret"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={keepsSecret && value === ''}
                />
              </FormControl>
            </FormItem>
          )}
        />

        {rootErrorMessage && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {rootErrorMessage}
          </p>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={pending || (isNew && !key.trim())}>
            {pending
              ? t('groupVars.form.saving')
              : isNew
                ? t('groupVars.addButton')
                : t('common.save')}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  )
}

function appliesTo({
  key,
  overrides,
  serviceTotal,
  unchecked,
  tPlural,
}: {
  key: string
  overrides: string[]
  serviceTotal: number
  unchecked: number
  tPlural: I18nContextValue['tPlural']
}): string {
  if (overrides.length > 0) {
    return tPlural(
      overrides.length,
      'groupVars.applies.overridden.one',
      'groupVars.applies.overridden.other',
      { services: overrides.join(', '), key }
    )
  }
  if (unchecked > 0) {
    return tPlural(
      serviceTotal,
      'groupVars.applies.withUnchecked.one',
      'groupVars.applies.withUnchecked.other',
      { unchecked, key }
    )
  }
  return tPlural(
    serviceTotal,
    'groupVars.applies.all.one',
    'groupVars.applies.all.other'
  )
}
