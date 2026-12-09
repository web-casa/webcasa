// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  createPlatformShieldEntry,
  createProjectShieldEntry,
  deletePlatformShieldEntry,
  deleteProjectShieldEntry,
  updatePlatformShieldEntry,
  updateProjectShieldEntry,
} from '@/api/client'
import {
  listPlatformShieldEntriesOptions,
  listPlatformShieldEntriesQueryKey,
  listProjectShieldEntriesOptions,
  listProjectShieldEntriesQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  CreateShieldEntryRequest,
  ShieldEntryResponse,
  ShieldEntryVerdict,
  UpdateShieldEntryRequest,
} from '@/api/client/types.gen'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { openSettingsSection } from '@/hooks/useOpenSectionFromHash'
import { useI18n, type TranslateFn } from '@/i18n'
import {
  isoToLocalInput,
  localInputToIso,
  shieldVerdictBadge,
} from '@/lib/shield'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ListChecks, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

function getVerdicts(t: TranslateFn): ReadonlyArray<{
  value: ShieldEntryVerdict
  label: string
  description: string
  badge: string
}> {
  return [
    {
      value: 'allow',
      label: t('projectShield.entries.verdict.allow.label'),
      description: t('projectShield.entries.verdict.allow.description'),
      badge: t('projectShield.entries.verdict.allow.badge'),
    },
    {
      value: 'log',
      label: t('projectShield.entries.verdict.log.label'),
      description: t('projectShield.entries.verdict.log.description'),
      badge: t('projectShield.entries.verdict.log.badge'),
    },
    {
      value: 'challenge',
      label: t('projectShield.entries.verdict.challenge.label'),
      description: t('projectShield.entries.verdict.challenge.description'),
      badge: t('projectShield.entries.verdict.challenge.badge'),
    },
    {
      value: 'block',
      label: t('projectShield.entries.verdict.block.label'),
      description: t('projectShield.entries.verdict.block.description'),
      badge: t('projectShield.entries.verdict.block.badge'),
    },
  ]
}

/**
 * What an address entry may do. Allowing or blocking an address is IP
 * access's job: it acts in every Shield mode, where a Shield entry acts only
 * in selective and attack mode, so offering both would let a "block" that
 * blocks nothing sit next to one that does.
 */
const ADDRESS_VERDICTS: ReadonlyArray<ShieldEntryVerdict> = ['challenge', 'log']

/** The section on the same page that allows or blocks addresses. */
const IP_ACCESS_SECTION = 'ip-access'

function createEntrySchema(t: TranslateFn) {
  return z
    .object({
      match: z.enum(['network', 'ja4']),
      value: z
        .string()
        .trim()
        .max(128, t('projectShield.entries.validation.valueMax')),
      verdict: z.enum(['allow', 'log', 'challenge', 'block']),
      note: z
        .string()
        .trim()
        .max(500, t('projectShield.entries.validation.noteMax')),
      expires_at: z.string(),
    })
    .superRefine((entry, ctx) => {
      if (entry.value === '') {
        ctx.addIssue({
          code: 'custom',
          path: ['value'],
          message:
            entry.match === 'network'
              ? t('projectShield.entries.validation.networkRequired')
              : t('projectShield.entries.validation.ja4Required'),
        })
      }
      if (entry.expires_at !== '') {
        const expiry = localInputToIso(entry.expires_at)
        if (expiry === null || new Date(expiry).getTime() <= Date.now()) {
          ctx.addIssue({
            code: 'custom',
            path: ['expires_at'],
            message: t('projectShield.entries.validation.futureExpiry'),
          })
        }
      }
    })
}

type EntryForm = z.infer<ReturnType<typeof createEntrySchema>>

const ENTRY_FORM_FIELDS: ReadonlyArray<keyof EntryForm> = [
  'match',
  'value',
  'verdict',
  'note',
  'expires_at',
]

const EMPTY_ENTRY: EntryForm = {
  match: 'network',
  value: '',
  verdict: 'challenge',
  note: '',
  expires_at: '',
}

/** The verdicts the form offers for what the entry matches. */
function verdictsFor(
  verdicts: ReturnType<typeof getVerdicts>,
  match: EntryForm['match'],
  current: ShieldEntryVerdict | null
) {
  if (match === 'ja4') return verdicts
  // An address entry saved before keeps its verdict while it is edited.
  return verdicts.filter(
    (verdict) =>
      ADDRESS_VERDICTS.includes(verdict.value) || verdict.value === current
  )
}

function entryToForm(entry: ShieldEntryResponse): EntryForm {
  return {
    match: entry.ja4 ? 'ja4' : 'network',
    value: entry.network ?? entry.ja4 ?? '',
    verdict: entry.verdict,
    note: entry.note ?? '',
    expires_at: isoToLocalInput(entry.expires_at),
  }
}

function entryLabel(entry: ShieldEntryResponse, t: TranslateFn) {
  return (
    entry.network ??
    entry.ja4 ??
    t('projectShield.entries.fallbackLabel', { id: entry.id })
  )
}

/**
 * Whose entries a panel edits. Platform entries apply to every service;
 * a service's own entries apply to all of its environments. Every entry that
 * matches counts: the strictest verdict wins, and an allow passes the client.
 */
export type ShieldEntriesScope =
  { kind: 'platform' } | { kind: 'project'; projectId: number }

/**
 * Operator entries (ADR 066 D2): addresses, ranges and fingerprints with a
 * verdict the operator sets, for the platform or for one service.
 */
export function ShieldEntriesPanel({ scope }: { scope: ShieldEntriesScope }) {
  const { t, locale, formatDate } = useI18n()
  const queryClient = useQueryClient()
  const projectPath =
    scope.kind === 'project' ? { project_id: scope.projectId } : null
  const scopeCopy =
    scope.kind === 'platform'
      ? {
          reach: t('projectShield.entries.scope.platform.reach'),
          empty: t('projectShield.entries.scope.platform.empty'),
        }
      : {
          reach: t('projectShield.entries.scope.project.reach'),
          empty: t('projectShield.entries.scope.project.empty'),
        }
  const verdicts = useMemo(() => getVerdicts(t), [t])
  const [dialogOpen, setDialogOpen] = useState(false)
  // The entry being edited; `null` while creating one.
  const [editing, setEditing] = useState<ShieldEntryResponse | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ShieldEntryResponse | null>(
    null
  )

  const platformEntries = useQuery({
    ...listPlatformShieldEntriesOptions(),
    enabled: projectPath === null,
  })
  const projectEntries = useQuery({
    ...listProjectShieldEntriesOptions({
      path: projectPath ?? { project_id: 0 },
    }),
    enabled: projectPath !== null,
  })
  const entries = projectPath ? projectEntries : platformEntries
  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: projectPath
        ? listProjectShieldEntriesQueryKey({ path: projectPath })
        : listPlatformShieldEntriesQueryKey(),
    })

  const resolver = useMemo(() => zodResolver(createEntrySchema(t)), [t])

  const form = useForm<EntryForm>({
    resolver,
    defaultValues: EMPTY_ENTRY,
  })
  const errors = form.formState.errors
  const errorsRef = useRef(errors)
  useEffect(() => {
    errorsRef.current = errors
  })
  useEffect(() => {
    const clientFields = ENTRY_FORM_FIELDS.filter((field) => {
      const err = errorsRef.current[field]
      return (
        err !== undefined &&
        err.type !== 'server' &&
        err.type !== 'manual' &&
        err.type !== 'root'
      )
    })
    if (clientFields.length > 0) {
      void form.trigger(clientFields)
    }
  }, [locale, form])

  const match = useWatch({ control: form.control, name: 'match' })
  const chosenVerdict = useWatch({ control: form.control, name: 'verdict' })
  const verdictOptions = verdictsFor(verdicts, match, editing?.verdict ?? null)

  const onSaved = (message: string) => {
    toast.success(message)
    setDialogOpen(false)
    setEditing(null)
    void invalidate()
  }

  const create = useMutation({
    mutationFn: async (body: CreateShieldEntryRequest) => {
      const { data } = projectPath
        ? await createProjectShieldEntry({
            path: projectPath,
            body,
            throwOnError: true,
          })
        : await createPlatformShieldEntry({ body, throwOnError: true })
      return data
    },
    meta: { errorTitle: t('projectShield.entries.toast.addFailed') },
    onSuccess: () => onSaved(t('projectShield.entries.toast.added')),
  })
  const update = useMutation({
    mutationFn: async ({
      entryId,
      body,
    }: {
      entryId: number
      body: UpdateShieldEntryRequest
    }) => {
      const { data } = projectPath
        ? await updateProjectShieldEntry({
            path: { ...projectPath, entry_id: entryId },
            body,
            throwOnError: true,
          })
        : await updatePlatformShieldEntry({
            path: { entry_id: entryId },
            body,
            throwOnError: true,
          })
      return data
    },
    meta: { errorTitle: t('projectShield.entries.toast.updateFailed') },
    onSuccess: () => onSaved(t('projectShield.entries.toast.updated')),
  })
  const remove = useMutation({
    mutationFn: async (entryId: number) => {
      if (projectPath) {
        await deleteProjectShieldEntry({
          path: { ...projectPath, entry_id: entryId },
          throwOnError: true,
        })
      } else {
        await deletePlatformShieldEntry({
          path: { entry_id: entryId },
          throwOnError: true,
        })
      }
    },
    meta: { errorTitle: t('projectShield.entries.toast.deleteFailed') },
    onSuccess: () => {
      toast.success(t('projectShield.entries.toast.deleted'))
      setDeleteTarget(null)
      void invalidate()
    },
  })
  const saving = create.isPending || update.isPending

  const openCreate = () => {
    setEditing(null)
    form.reset(EMPTY_ENTRY)
    setDialogOpen(true)
  }
  const openEdit = (entry: ShieldEntryResponse) => {
    setEditing(entry)
    form.reset(entryToForm(entry))
    setDialogOpen(true)
  }

  const submit = form.handleSubmit((values) => {
    const note = values.note === '' ? null : values.note
    const expires_at = localInputToIso(values.expires_at)
    if (editing) {
      update.mutate({
        entryId: editing.id,
        body: { verdict: values.verdict, note, expires_at },
      })
      return
    }
    create.mutate({
      network: values.match === 'network' ? values.value : null,
      ja4: values.match === 'ja4' ? values.value : null,
      verdict: values.verdict,
      note,
      expires_at,
    })
  })

  const rows = entries.data ?? []
  const addButton = (
    <Button type="button" size="sm" onClick={openCreate}>
      <Plus className="mr-2 h-4 w-4" />
      {t('projectShield.entries.addButton')}
    </Button>
  )

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="max-w-3xl text-sm text-muted-foreground">
          {t('projectShield.entries.introPrefix', { reach: scopeCopy.reach })}
          <IpAccessLink label={t('projectShield.entries.ipAccessLink')} />
          {t('projectShield.entries.introSuffix')}
        </p>
        {rows.length > 0 && addButton}
      </div>
      <div className="min-w-0 rounded-lg border bg-card text-card-foreground">
        {entries.error && (
          <div className="p-4">
            <ReadFailure
              resource={t('projectShield.entries.resource')}
              error={entries.error}
              cached={entries.data !== undefined}
              onRetry={() => entries.refetch()}
              retrying={entries.isFetching}
              embedded
            />
          </div>
        )}
        {entries.data === undefined ? (
          entries.error ? null : (
            <div
              role="status"
              aria-label={t('projectShield.entries.loadingAria')}
              className="space-y-2 p-4"
            >
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          )
        ) : rows.length === 0 ? (
          <EmptyState
            size="compact"
            icon={ListChecks}
            title={t('projectShield.entries.emptyTitle')}
            description={scopeCopy.empty}
            action={addButton}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('projectShield.entries.colMatches')}</TableHead>
                <TableHead>{t('projectShield.entries.colVerdict')}</TableHead>
                <TableHead className="hidden md:table-cell">
                  {t('projectShield.entries.colNote')}
                </TableHead>
                <TableHead className="hidden md:table-cell">
                  {t('projectShield.entries.colExpires')}
                </TableHead>
                <TableHead className="text-right">
                  {t('projectShield.entries.colActions')}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((entry) => {
                const label = entryLabel(entry, t)
                const verdictBadge =
                  verdicts.find((v) => v.value === entry.verdict)?.badge ??
                  entry.verdict
                return (
                  <TableRow key={entry.id}>
                    <TableCell>
                      <span className="font-mono text-xs break-all">
                        {label}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {entry.ja4
                          ? t('projectShield.entries.kindJa4')
                          : t('projectShield.entries.kindNetwork')}
                      </span>
                      {!entry.ja4 &&
                        !ADDRESS_VERDICTS.includes(entry.verdict) && (
                          <span className="block text-xs text-muted-foreground">
                            {t('projectShield.entries.addressModeWarning')}
                          </span>
                        )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={shieldVerdictBadge(entry.verdict)}>
                        {verdictBadge}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden max-w-[20rem] truncate text-sm text-muted-foreground md:table-cell">
                      {entry.note || '—'}
                    </TableCell>
                    <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                      {entry.expires_at
                        ? formatDate(entry.expires_at, 'dateTime')
                        : t('projectShield.entries.expiresNever')}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          aria-label={t('projectShield.entries.editAria', {
                            label,
                          })}
                          onClick={() => openEdit(entry)}
                        >
                          <Pencil className="h-4 w-4" />
                          <span className="ml-1 max-sm:sr-only">
                            {t('common.edit')}
                          </span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          aria-label={t('projectShield.entries.deleteAria', {
                            label,
                          })}
                          onClick={() => setDeleteTarget(entry)}
                        >
                          <Trash2 className="h-4 w-4" />
                          <span className="ml-1 max-sm:sr-only">
                            {t('common.delete')}
                          </span>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (saving) return
          setDialogOpen(open)
          if (!open) setEditing(null)
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? t('projectShield.entries.dialog.editTitle')
                : t('projectShield.entries.dialog.addTitle')}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? t('projectShield.entries.dialog.editDescription')
                : t('projectShield.entries.dialog.addDescription', {
                    reach: scopeCopy.reach,
                  })}
            </DialogDescription>
          </DialogHeader>
          <form
            noValidate
            // The dialog renders in a portal, but React bubbles its submit
            // through the component tree to any form the panel sits in.
            onSubmit={(event) => {
              event.stopPropagation()
              void submit(event)
            }}
            className="space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
              <div className="space-y-2">
                <Label htmlFor="shield-entry-match">
                  {t('projectShield.entries.dialog.matchLabel')}
                </Label>
                <Controller
                  control={form.control}
                  name="match"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value)
                        // Allow and block are not offered for addresses.
                        if (
                          value === 'network' &&
                          !ADDRESS_VERDICTS.includes(form.getValues('verdict'))
                        ) {
                          form.setValue('verdict', 'challenge')
                        }
                      }}
                      disabled={editing !== null}
                    >
                      <SelectTrigger id="shield-entry-match">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="network">
                          {t('projectShield.entries.kindNetwork')}
                        </SelectItem>
                        <SelectItem value="ja4">
                          {t('projectShield.entries.kindJa4')}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="shield-entry-value">
                  {match === 'ja4'
                    ? t('projectShield.entries.dialog.fingerprintLabel')
                    : t('projectShield.entries.dialog.addressLabel')}
                </Label>
                <Input
                  id="shield-entry-value"
                  className="font-mono"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={
                    match === 'ja4'
                      ? 't13d1516h2_8daaf6152771_02713d6af862'
                      : '198.51.100.0/24'
                  }
                  readOnly={editing !== null}
                  aria-invalid={errors.value ? 'true' : undefined}
                  aria-describedby={
                    errors.value ? 'shield-entry-value-error' : undefined
                  }
                  {...form.register('value')}
                />
                {errors.value && (
                  <p
                    id="shield-entry-value-error"
                    className="text-sm text-destructive"
                  >
                    {errors.value.message}
                  </p>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="shield-entry-verdict">
                {t('projectShield.entries.dialog.verdictLabel')}
              </Label>
              <Controller
                control={form.control}
                name="verdict"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="shield-entry-verdict">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {verdictOptions.map((verdict) => (
                        <SelectItem key={verdict.value} value={verdict.value}>
                          {verdict.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <p className="text-xs text-muted-foreground">
                {
                  verdicts.find((verdict) => verdict.value === chosenVerdict)
                    ?.description
                }
              </p>
              {match === 'network' && (
                <p className="text-xs text-muted-foreground">
                  {t('projectShield.entries.dialog.addressHintPrefix')}
                  <IpAccessLink
                    label={t('projectShield.entries.ipAccessLink')}
                    onOpen={() => setDialogOpen(false)}
                  />
                  {t('projectShield.entries.dialog.addressHintSuffix')}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="shield-entry-note">
                {t('projectShield.entries.dialog.noteLabel')}
              </Label>
              <Input
                id="shield-entry-note"
                placeholder={t('projectShield.entries.dialog.notePlaceholder')}
                aria-invalid={errors.note ? 'true' : undefined}
                {...form.register('note')}
              />
              {errors.note && (
                <p className="text-sm text-destructive">
                  {errors.note.message}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="shield-entry-expires">
                {t('projectShield.entries.dialog.expiresLabel')}
              </Label>
              <Input
                id="shield-entry-expires"
                type="datetime-local"
                aria-invalid={errors.expires_at ? 'true' : undefined}
                aria-describedby={
                  errors.expires_at ? 'shield-entry-expires-error' : undefined
                }
                {...form.register('expires_at')}
              />
              {errors.expires_at && (
                <p
                  id="shield-entry-expires-error"
                  className="text-sm text-destructive"
                >
                  {errors.expires_at.message}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => {
                  setDialogOpen(false)
                  setEditing(null)
                }}
              >
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editing
                  ? t('projectShield.entries.dialog.saveButton')
                  : t('projectShield.entries.addButton')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        resourceType={t('projectShield.entries.delete.resourceType')}
        resourceName={deleteTarget ? entryLabel(deleteTarget, t) : ''}
        consequences={t('projectShield.entries.delete.consequences')}
        isPending={remove.isPending}
        onConfirm={() => {
          if (!deleteTarget) return
          remove.mutate(deleteTarget.id)
        }}
      />
    </div>
  )
}

/** Opens the IP access section on the same settings page. */
function IpAccessLink({
  label,
  onOpen,
}: {
  label: string
  onOpen?: () => void
}) {
  return (
    <button
      type="button"
      className="font-medium text-foreground underline underline-offset-4"
      onClick={() => {
        onOpen?.()
        openSettingsSection(IP_ACCESS_SECTION)
      }}
    >
      {label}
    </button>
  )
}
