// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query'
import { Callout } from '@temps-sdk/ds'
import { HardDrive, Link2, Loader2, Plus, Trash2, Unlink } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { ResponsivePagination } from '@/components/ui/responsive-pagination'
import { SettingsSection } from '@/components/ui/settings-section'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorAlert } from '@/components/utils/ErrorAlert'
import { useIsInstanceAdmin } from '@/hooks/useIsInstanceAdmin'
import { useI18n } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import {
  attachEnvironmentVolume,
  createAttachVolumeFormSchema,
  createCreateVolumeFormSchema,
  createEnvironmentVolume,
  deleteEnvironmentVolume,
  detachEnvironmentVolume,
  environmentVolumeListQueryKey,
  environmentVolumeStatusQueryKey,
  environmentVolumesQueryKey,
  getEnvironmentVolumeStatus,
  isPermissionDenied,
  listEnvironmentVolumes,
  toCreateVolumeRequest,
  volumeDeleteConsequence,
  volumeDeletedMessage,
  volumeBlockerText,
  volumeLocation,
  type AttachVolumeFormValues,
  type CreateVolumeFormValues,
  type EnvironmentVolume,
  type EnvironmentVolumeStatus,
} from '@/lib/environment-workload'

const PAGE_SIZE = 20
const CREATE_VOLUME_FIELDS: ReadonlyArray<keyof CreateVolumeFormValues> = [
  'name',
  'sizeMb',
  'retainOnDelete',
]
const ATTACH_VOLUME_FIELDS: ReadonlyArray<keyof AttachVolumeFormValues> = [
  'mountPath',
  'readOnly',
]

/**
 * An environment's volumes (ADR-055 §12): create, attach at a mount path,
 * detach and delete, and whether the next deployment mounts them.
 * Instance-admin only, like the API behind it.
 */
export function EnvironmentVolumesCard({
  environmentId,
}: {
  environmentId: number
}) {
  const { t, locale } = useI18n()
  const isAdmin = useIsInstanceAdmin()
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [createOpen, setCreateOpen] = useState(false)
  const [attachTarget, setAttachTarget] = useState<EnvironmentVolume | null>(
    null
  )
  const [detachTarget, setDetachTarget] = useState<EnvironmentVolume | null>(
    null
  )
  const [deleteTarget, setDeleteTarget] = useState<EnvironmentVolume | null>(
    null
  )
  const [writeDenied, setWriteDenied] = useState<string | null>(null)

  const listQuery = useQuery({
    queryKey: environmentVolumeListQueryKey(environmentId, page, PAGE_SIZE),
    queryFn: () => listEnvironmentVolumes(environmentId, page, PAGE_SIZE),
    enabled: isAdmin,
    placeholderData: keepPreviousData,
  })
  const statusQuery = useQuery({
    queryKey: environmentVolumeStatusQueryKey(environmentId),
    queryFn: () => getEnvironmentVolumeStatus(environmentId),
    enabled: isAdmin,
  })

  const createResolver = useMemo(
    () => zodResolver(createCreateVolumeFormSchema(t)),
    [t]
  )
  const attachResolver = useMemo(
    () => zodResolver(createAttachVolumeFormSchema(t)),
    [t]
  )
  const createForm = useForm<CreateVolumeFormValues>({
    resolver: createResolver,
    defaultValues: { name: '', sizeMb: '', retainOnDelete: true },
  })
  const attachForm = useForm<AttachVolumeFormValues>({
    resolver: attachResolver,
    defaultValues: { mountPath: '/data', readOnly: false },
  })

  const createErrorsRef = useRef(createForm.formState.errors)
  useEffect(() => {
    createErrorsRef.current = createForm.formState.errors
  })
  const { trigger: triggerCreate } = createForm
  useEffect(() => {
    const clientFields = CREATE_VOLUME_FIELDS.filter((field) => {
      const err = createErrorsRef.current[field]
      return err && err.type !== 'server' && err.type !== 'manual'
    })
    if (clientFields.length > 0) {
      void triggerCreate(clientFields)
    }
  }, [locale, triggerCreate])

  const attachErrorsRef = useRef(attachForm.formState.errors)
  useEffect(() => {
    attachErrorsRef.current = attachForm.formState.errors
  })
  const { trigger: triggerAttach } = attachForm
  useEffect(() => {
    const clientFields = ATTACH_VOLUME_FIELDS.filter((field) => {
      const err = attachErrorsRef.current[field]
      return err && err.type !== 'server' && err.type !== 'manual'
    })
    if (clientFields.length > 0) {
      void triggerAttach(clientFields)
    }
  }, [locale, triggerAttach])

  const refresh = () => {
    void queryClient.invalidateQueries({
      queryKey: environmentVolumesQueryKey(environmentId),
    })
  }

  const onWriteError = (title: string) => (error: unknown) => {
    const detail = problemDetail(
      error,
      t('projectEnvVolumes.errorDetailFallback', { title })
    )
    if (isPermissionDenied(error)) setWriteDenied(detail)
    toast.error(title, { description: detail })
  }

  const create = useMutation({
    mutationFn: (values: CreateVolumeFormValues) =>
      createEnvironmentVolume(environmentId, toCreateVolumeRequest(values)),
    onSuccess: (volume) => {
      refresh()
      setCreateOpen(false)
      createForm.reset()
      toast.success(
        t('projectEnvVolumes.toast.createdTitle', { name: volume.name }),
        {
          description: t('projectEnvVolumes.toast.createdDesc'),
        }
      )
    },
    onError: onWriteError(t('projectEnvVolumes.toast.createError')),
  })

  const attach = useMutation({
    mutationFn: ({
      volume,
      values,
    }: {
      volume: EnvironmentVolume
      values: AttachVolumeFormValues
    }) =>
      attachEnvironmentVolume(environmentId, volume.id, {
        mount_path: values.mountPath,
        read_only: values.readOnly,
      }),
    onSuccess: (volume) => {
      refresh()
      setAttachTarget(null)
      toast.success(
        t('projectEnvVolumes.toast.attachedTitle', {
          name: volume.name,
          mountPath:
            volume.attachment?.mount_path ??
            t('projectEnvVolumes.toast.itsMountPath'),
        }),
        { description: t('projectEnvVolumes.toast.attachedDesc') }
      )
    },
    onError: onWriteError(t('projectEnvVolumes.toast.attachError')),
  })

  const detach = useMutation({
    mutationFn: (volume: EnvironmentVolume) =>
      detachEnvironmentVolume(environmentId, volume.id),
    onSuccess: (volume) => {
      refresh()
      setDetachTarget(null)
      toast.success(
        t('projectEnvVolumes.toast.detachedTitle', { name: volume.name }),
        {
          description: t('projectEnvVolumes.toast.detachedDesc'),
        }
      )
    },
    onError: (error) => {
      setDetachTarget(null)
      onWriteError(t('projectEnvVolumes.toast.detachError'))(error)
    },
  })

  const remove = useMutation({
    mutationFn: (volume: EnvironmentVolume) =>
      deleteEnvironmentVolume(environmentId, volume.id),
    onSuccess: (result) => {
      if (listQuery.data?.volumes.length === 1 && page > 1) setPage(page - 1)
      refresh()
      setDeleteTarget(null)
      toast.success(volumeDeletedMessage(result, t))
    },
    onError: (error) => {
      setDeleteTarget(null)
      onWriteError(t('projectEnvVolumes.toast.deleteError'))(error)
    },
  })

  const openAttach = (volume: EnvironmentVolume) => {
    attachForm.reset({
      mountPath: volume.attachment?.mount_path ?? '/data',
      readOnly: volume.attachment?.read_only ?? false,
    })
    setAttachTarget(volume)
  }

  if (!isAdmin) {
    return (
      <Section>
        <AdminOnlyNotice />
      </Section>
    )
  }

  if (listQuery.isPending) {
    return (
      <Section>
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      </Section>
    )
  }

  if (listQuery.isError) {
    return (
      <Section>
        {isPermissionDenied(listQuery.error) ? (
          <AdminOnlyNotice
            detail={problemDetail(
              listQuery.error,
              t('projectEnvVolumes.permissionDenied')
            )}
          />
        ) : (
          <ErrorAlert
            title={t('projectEnvVolumes.loadErrorTitle')}
            description={problemDetail(
              listQuery.error,
              t('projectEnvVolumes.loadErrorFallback')
            )}
            retry={() => listQuery.refetch()}
            retrying={listQuery.isFetching}
          />
        )}
      </Section>
    )
  }

  const list = listQuery.data
  const readOnly = writeDenied !== null
  const totalPages = Math.max(1, Math.ceil(list.total / list.page_size))

  return (
    <Section>
      <div className="space-y-4">
        {readOnly ? (
          <Callout tone="warning" title={t('projectEnvVolumes.readOnlyTitle')}>
            {writeDenied}
          </Callout>
        ) : null}

        <StatusView query={statusQuery} />

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {list.total === 1
              ? t('projectEnvVolumes.count.one')
              : t('projectEnvVolumes.count.other', { count: list.total })}
          </p>
          <Button
            type="button"
            size="sm"
            className="w-full sm:w-auto"
            disabled={readOnly}
            onClick={() => {
              createForm.reset()
              setCreateOpen(true)
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            {t('projectEnvVolumes.create.button')}
          </Button>
        </div>

        {list.volumes.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            {t('projectEnvVolumes.empty.part1')} <code>data</code>
            {t('projectEnvVolumes.empty.part2')} <code>/data</code>{' '}
            {t('projectEnvVolumes.empty.part3')}
          </p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {list.volumes.map((volume) => (
              <VolumeRow
                key={volume.id}
                volume={volume}
                disabled={readOnly}
                onAttach={() => openAttach(volume)}
                onDetach={() => setDetachTarget(volume)}
                onDelete={() => setDeleteTarget(volume)}
              />
            ))}
          </ul>
        )}

        {list.total > list.page_size ? (
          <ResponsivePagination
            page={page}
            pageSize={list.page_size}
            total={list.total}
            totalPages={totalPages}
            onPageChange={setPage}
            ariaLabel={t('projectEnvVolumes.paginationAria')}
          />
        ) : null}
      </div>

      <Dialog
        open={createOpen}
        onOpenChange={(open) => {
          if (!create.isPending) setCreateOpen(open)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('projectEnvVolumes.create.button')}</DialogTitle>
            <DialogDescription>
              {t('projectEnvVolumes.create.description')}
            </DialogDescription>
          </DialogHeader>
          <Form {...createForm}>
            <form
              noValidate
              className="space-y-4"
              onSubmit={createForm.handleSubmit((values) =>
                create.mutate(values)
              )}
            >
              <FormField
                control={createForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('projectEnvVolumes.create.nameLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="data" autoComplete="off" {...field} />
                    </FormControl>
                    <FormDescription>
                      {t('projectEnvVolumes.create.nameDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={createForm.control}
                name="sizeMb"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('projectEnvVolumes.create.sizeMbLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        inputMode="numeric"
                        placeholder="1024"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={createForm.control}
                name="retainOnDelete"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start gap-2 space-y-0">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(value) =>
                          field.onChange(value === true)
                        }
                      />
                    </FormControl>
                    <div className="space-y-1">
                      <FormLabel>
                        {t('projectEnvVolumes.create.retainLabel')}
                      </FormLabel>
                      <FormDescription>
                        {t('projectEnvVolumes.create.retainDesc')}
                      </FormDescription>
                    </div>
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={create.isPending}
                  onClick={() => setCreateOpen(false)}
                >
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={create.isPending}>
                  {create.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  {t('projectEnvVolumes.create.button')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={attachTarget !== null}
        onOpenChange={(open) => {
          if (!open && !attach.isPending) setAttachTarget(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t('projectEnvVolumes.attach.title', {
                name: attachTarget?.name ?? t('projectEnvVolumes.resourceType'),
              })}
            </DialogTitle>
            <DialogDescription>
              {t('projectEnvVolumes.attach.description')}
            </DialogDescription>
          </DialogHeader>
          <Form {...attachForm}>
            <form
              noValidate
              className="space-y-4"
              onSubmit={attachForm.handleSubmit((values) => {
                if (attachTarget)
                  attach.mutate({ volume: attachTarget, values })
              })}
            >
              <FormField
                control={attachForm.control}
                name="mountPath"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('projectEnvVolumes.attach.mountPathLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="/data"
                        autoComplete="off"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {t('projectEnvVolumes.attach.mountPathDesc')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={attachForm.control}
                name="readOnly"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center gap-2 space-y-0">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(value) =>
                          field.onChange(value === true)
                        }
                      />
                    </FormControl>
                    <FormLabel>
                      {t('projectEnvVolumes.attach.readOnlyLabel')}
                    </FormLabel>
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={attach.isPending}
                  onClick={() => setAttachTarget(null)}
                >
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={attach.isPending}>
                  {attach.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  {t('projectEnvVolumes.attach.submit')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={detachTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDetachTarget(null)
        }}
        resourceType={t('projectEnvVolumes.resourceType')}
        resourceName={detachTarget?.name ?? ''}
        verb={t('projectEnvVolumes.detach.verb')}
        irreversible={false}
        consequences={
          detachTarget?.attachment
            ? t('projectEnvVolumes.detach.consequencesAtPath', {
                mountPath: detachTarget.attachment.mount_path,
              })
            : t('projectEnvVolumes.detach.consequences')
        }
        isPending={detach.isPending}
        onConfirm={() => {
          if (detachTarget) detach.mutate(detachTarget)
        }}
      />

      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        resourceType={t('projectEnvVolumes.resourceType')}
        resourceName={deleteTarget?.name ?? ''}
        consequences={
          deleteTarget ? volumeDeleteConsequence(deleteTarget, t) : undefined
        }
        irreversible={!(deleteTarget?.retain_on_delete ?? false)}
        requireTypedName={
          deleteTarget !== null &&
          !deleteTarget.retain_on_delete &&
          deleteTarget.node_id != null
        }
        isPending={remove.isPending}
        onConfirm={() => {
          if (deleteTarget) remove.mutate(deleteTarget)
        }}
      />
    </Section>
  )
}

function Section({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  return (
    <SettingsSection
      id="setting-environment-volumes"
      title={t('projectEnvVolumes.title')}
      description={t('projectEnvVolumes.description')}
      icon={HardDrive}
    >
      {children}
    </SettingsSection>
  )
}

function AdminOnlyNotice({ detail }: { detail?: string }) {
  const { t } = useI18n()
  return (
    <Callout tone="info" title={t('projectEnvVolumes.adminOnly.title')}>
      <p>
        {t('projectEnvVolumes.adminOnly.part1')} <code>data</code>{' '}
        {t('projectEnvVolumes.adminOnly.part2')} <code>/data</code>{' '}
        {t('projectEnvVolumes.adminOnly.part3')}
      </p>
      {detail ? <p className="mt-1 text-muted-foreground">{detail}</p> : null}
    </Callout>
  )
}

/** Whether the next deployment mounts the attached volumes, and why not. */
function StatusView({
  query,
}: {
  query: UseQueryResult<EnvironmentVolumeStatus, Error>
}) {
  const { t } = useI18n()
  if (query.isPending) {
    return <Skeleton className="h-14 w-full" aria-busy="true" />
  }
  if (query.isError) {
    return (
      <ErrorAlert
        title={t('projectEnvVolumes.status.errorTitle')}
        description={problemDetail(
          query.error,
          t('projectEnvVolumes.status.errorFallback')
        )}
        retry={() => query.refetch()}
        retrying={query.isFetching}
      />
    )
  }
  const status = query.data
  if (status.active) {
    return (
      <Callout
        tone="success"
        title={t('projectEnvVolumes.status.mountedTitle')}
      >
        {status.attached === 1
          ? t('projectEnvVolumes.status.mountedOne')
          : t('projectEnvVolumes.status.mountedOther', {
              count: status.attached,
            })}
      </Callout>
    )
  }
  const reason = volumeBlockerText(status, t)
  if (status.attached === 0) {
    return (
      <Callout
        tone="info"
        title={t('projectEnvVolumes.status.noneAttachedTitle')}
      >
        <p>{reason}</p>
      </Callout>
    )
  }
  return (
    <Callout
      tone="warning"
      title={t('projectEnvVolumes.status.notMountedTitle')}
    >
      <p>{reason}</p>
      <p className="mt-1 text-muted-foreground">
        {t('projectEnvVolumes.status.notMountedFooter')}
      </p>
    </Callout>
  )
}

function VolumeRow({
  volume,
  disabled,
  onAttach,
  onDetach,
  onDelete,
}: {
  volume: EnvironmentVolume
  disabled: boolean
  onAttach: () => void
  onDetach: () => void
  onDelete: () => void
}) {
  const { t } = useI18n()
  const location = volumeLocation(volume, t)
  return (
    <li className="flex flex-col gap-3 p-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-medium">{volume.name}</span>
          {volume.attachment ? (
            <Badge variant="success-subtle">
              {volume.attachment.mount_path}
              {volume.attachment.read_only
                ? t('projectEnvVolumes.row.readOnlySuffix')
                : ''}
            </Badge>
          ) : (
            <Badge variant="neutral-subtle">
              {t('projectEnvVolumes.row.detached')}
            </Badge>
          )}
          {volume.retain_on_delete ? (
            <Badge variant="outline">
              {t('projectEnvVolumes.row.dataKeptOnDelete')}
            </Badge>
          ) : null}
          {volume.size_mb != null ? (
            <Badge variant="outline">{volume.size_mb} MB</Badge>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">
          {volume.pin_reason
            ? t('projectEnvVolumes.row.dataLocationWithReason', {
                location,
                reason: volume.pin_reason,
              })
            : t('projectEnvVolumes.row.dataLocation', { location })}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={onAttach}
        >
          <Link2 className="h-4 w-4 sm:mr-2" />
          <span className="max-sm:sr-only">
            {volume.attachment
              ? t('projectEnvVolumes.row.changeMount')
              : t('projectEnvVolumes.attach.submit')}
          </span>
        </Button>
        {volume.attachment ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={onDetach}
          >
            <Unlink className="h-4 w-4 sm:mr-2" />
            <span className="max-sm:sr-only">
              {t('projectEnvVolumes.detach.verb')}
            </span>
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={onDelete}
          className="text-destructive hover:text-destructive"
        >
          <Trash2 className="h-4 w-4 sm:mr-2" />
          <span className="max-sm:sr-only">{t('common.delete')}</span>
        </Button>
      </div>
    </li>
  )
}
