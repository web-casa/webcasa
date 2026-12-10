// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  externalServiceBackupPreflightOptions,
  externalServiceBackupPreflightQueryKey,
  runExternalServiceBackupMutation,
} from '@/api/client/@tanstack/react-query.gen'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { backupDestinationsOptions } from './backup-destinations-query'
import { announceOperation } from '@/components/operations/operations-tray-store'
import { useI18n } from '@/i18n'
import { AlertTriangle, HardDrive, Loader2, Star } from 'lucide-react'
import { useEffect } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import {
  DestinationsLoadError,
  DestinationsRefreshWarning,
  DestinationsRestricted,
  DestinationsSkeleton,
  NoDestinationsConfigured,
} from './TriggerBackupDestinationStatus'
import {
  canSubmitBackup,
  confirmRestartParam,
  deriveDestinationState,
  deriveRestartGate,
  destinationToSubmit,
  restartGateAllowsSubmit,
  type RestartGate,
  knownDestinations,
  selectionStatus,
  shouldRetryDestinationRead,
} from './trigger-backup-state'

type FormValues = {
  s3_source_id?: number
  backup_type?: string
  /** Acknowledges that this backup restarts the database (#1415). */
  confirm_restart?: boolean
}

interface TriggerBackupDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  serviceId: number
  serviceName: string
  onSuccess?: () => void
}

export function TriggerBackupDialog({
  open,
  onOpenChange,
  serviceId,
  serviceName,
  onSuccess,
}: TriggerBackupDialogProps) {
  const { t } = useI18n()
  const destinationsQuery = useQuery({
    ...backupDestinationsOptions(),
    enabled: open,
    retry: shouldRetryDestinationRead,
  })

  // Loading, failed read, failed refresh over cached data, empty, or ready.
  // A failed read must never look like "no destinations configured".
  const destinationState = deriveDestinationState(
    {
      data: destinationsQuery.data,
      error: destinationsQuery.error,
      isPending: destinationsQuery.isPending,
      isError: destinationsQuery.isError,
    },
    t
  )
  // The list the form shows: fresh, or the last loaded one after a failed
  // refresh. Undefined while availability is unknown or nothing exists.
  const s3Sources = knownDestinations(destinationState)
  const retryDestinations = () => {
    void destinationsQuery.refetch()
  }

  // Whether this backup restarts the database (PostgreSQL with WAL
  // archiving off). Fetched each time the dialog opens: archiving state
  // changes after the first backup.
  const preflightQuery = useQuery({
    ...externalServiceBackupPreflightOptions({ path: { id: serviceId } }),
    enabled: open,
    staleTime: 0,
    retry: false,
  })
  const restartGate = deriveRestartGate(
    {
      data: preflightQuery.data,
      isPending: preflightQuery.isPending,
      isError: preflightQuery.isError,
    },
    t
  )

  const form = useForm<FormValues>({
    defaultValues: {
      backup_type: 'full',
      confirm_restart: false,
    },
  })
  const restartConfirmed =
    useWatch({ control: form.control, name: 'confirm_restart' }) === true
  const selectedSourceId = useWatch({
    control: form.control,
    name: 's3_source_id',
  })
  const selection = s3Sources
    ? selectionStatus(s3Sources, selectedSourceId)
    : 'none'
  const canSubmit =
    canSubmitBackup(
      destinationState,
      destinationToSubmit(destinationState, selectedSourceId)
    ) && restartGateAllowsSubmit(restartGate, restartConfirmed)

  // The user's explicitly-flagged default S3 source, if any. Used in
  // the FormDescription render below ("Defaults to ⭐ Cloudflare …") and
  // as the first-choice preselect in the effect below.
  const defaultSource = s3Sources?.find((s) => s.is_default === true)

  // Pre-select a Storage Destination when the dialog opens:
  //   1. The default source, if any.
  //   2. Otherwise, the first source in the list — saves an extra click
  //      and matches what most operators want when they only have one or
  //      two sources configured. Without this, the Select renders blank
  //      and the user has to expand it manually.
  useEffect(() => {
    if (!open || !s3Sources || s3Sources.length === 0) return
    if (form.getValues('s3_source_id') !== undefined) return
    const preferred = defaultSource ?? s3Sources[0]
    form.setValue('s3_source_id', preferred.id)
  }, [open, s3Sources, defaultSource, form])

  const queryClient = useQueryClient()
  const runBackupMutation = useMutation({
    ...runExternalServiceBackupMutation(),
    meta: {
      errorTitle: t('serviceBackup.dialog.triggerFailed'),
    },
    // onSettled, not onError: a local onError would replace the app-wide
    // default that shows the error toast, leaving a failed run unexplained.
    onSettled: (_data, error) => {
      if (!error) return
      // A 409 means the server found a restart the dialog did not know
      // about; re-check so the acknowledgement appears.
      void queryClient.invalidateQueries({
        queryKey: externalServiceBackupPreflightQueryKey({
          path: { id: serviceId },
        }),
      })
    },
    onSuccess: (response) => {
      announceOperation(
        queryClient,
        t('serviceBackup.dialog.startedToastTitle'),
        {
          description: response.restarts_database
            ? t('serviceBackup.dialog.startedToastRestartDescription', {
                serviceName,
              })
            : t('serviceBackup.dialog.startedToastDescription', {
                serviceName,
              }),
        }
      )
      form.reset()
      onOpenChange(false)
      onSuccess?.()
    },
  })

  const onSubmit = (values: FormValues) => {
    // A refused list names no destination, so none is sent and the server uses
    // the default. Otherwise never submit while availability is unknown, or to
    // a destination the loaded list no longer contains. The submit button is
    // already disabled in those states; this guards Enter-key submission.
    const sourceId = destinationToSubmit(destinationState, values.s3_source_id)
    if (!canSubmitBackup(destinationState, sourceId)) return
    const confirmed = values.confirm_restart === true
    if (!restartGateAllowsSubmit(restartGate, confirmed)) return
    runBackupMutation.mutate({
      path: { id: serviceId },
      body: {
        backup_type: values.backup_type || 'full',
        s3_source_id: sourceId,
        confirm_restart: confirmRestartParam(restartGate, confirmed),
      },
    })
  }

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      form.reset()
    }
    onOpenChange(newOpen)
  }

  const showStatusFooter =
    destinationState.kind === 'loading' ||
    destinationState.kind === 'error' ||
    destinationState.kind === 'empty'

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HardDrive className="h-5 w-5" />
            {t('serviceBackup.dialog.title')}
          </DialogTitle>
          <DialogDescription>
            {t('serviceBackup.dialog.descriptionPrefix')}{' '}
            <strong>{serviceName}</strong>{' '}
            {t('serviceBackup.dialog.descriptionSuffix')}
          </DialogDescription>
        </DialogHeader>

        {destinationState.kind === 'loading' ? <DestinationsSkeleton /> : null}
        {destinationState.kind === 'error' ? (
          <DestinationsLoadError
            failure={destinationState.failure}
            onRetry={retryDestinations}
            isRetrying={destinationsQuery.isFetching}
          />
        ) : null}
        {destinationState.kind === 'empty' ? (
          <NoDestinationsConfigured />
        ) : null}
        {showStatusFooter ? (
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
            >
              {t('common.cancel')}
            </Button>
            {destinationState.kind !== 'empty' ? (
              <Button type="button" disabled>
                {t('serviceBackup.dialog.startButton')}
              </Button>
            ) : null}
          </DialogFooter>
        ) : null}
        {s3Sources || destinationState.kind === 'restricted' ? (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {destinationState.kind === 'restricted' ? (
                <DestinationsRestricted />
              ) : null}
              {destinationState.kind === 'stale' ? (
                <DestinationsRefreshWarning
                  failure={destinationState.failure}
                  onRetry={retryDestinations}
                  isRetrying={destinationsQuery.isFetching}
                />
              ) : null}
              {s3Sources ? (
                <FormField
                  control={form.control}
                  name="s3_source_id"
                  render={({ field }) => {
                    const selectedSource = s3Sources?.find(
                      (s) => s.id === field.value
                    )
                    const selectedIsDefault =
                      selectedSource?.is_default === true
                    return (
                      <FormItem>
                        <FormLabel>
                          {t('serviceBackup.dialog.destinationLabel')}
                        </FormLabel>
                        <Select
                          onValueChange={(v) => field.onChange(Number(v))}
                          value={field.value?.toString()}
                        >
                          <FormControl>
                            <SelectTrigger>
                              {/* Explicit children override Radix's default
                              behavior of mirroring the selected SelectItem's
                              full two-line (name + bucket-path) content into
                              the trigger, which has no width/height budget
                              for it and wraps ugly. Show a compact
                              single-line summary here instead; the bucket
                              path is still visible in the open dropdown and
                              in the FormDescription below. */}
                              <SelectValue
                                placeholder={t(
                                  'serviceBackup.dialog.destinationPlaceholder'
                                )}
                              >
                                {selectedSource && (
                                  <span className="flex min-w-0 items-center gap-1.5">
                                    <span className="truncate">
                                      {selectedSource.name}
                                    </span>
                                    {selectedIsDefault ? (
                                      <span
                                        title={t(
                                          'serviceBackup.dialog.defaultSourceTitle'
                                        )}
                                        className="inline-flex shrink-0 items-center gap-0.5 text-xs text-amber-700 dark:text-amber-400"
                                      >
                                        <Star className="h-3 w-3 fill-current" />
                                        {t('serviceBackup.dialog.defaultBadge')}
                                      </span>
                                    ) : null}
                                  </span>
                                )}
                              </SelectValue>
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {s3Sources?.map((source) => {
                              const isDefault = source.is_default === true
                              return (
                                // pl-2 overrides the shadcn SelectItem default of
                                // pl-8 (which reserves a check-mark gutter we
                                // don't render here). Without this override the
                                // menu rows look indented relative to the trigger
                                // when an option is selected. The hidden check
                                // <span> inside SelectItem still positions
                                // absolutely at left-2; we accept the slight
                                // visual overlap because we never render it.
                                <SelectItem
                                  key={source.id}
                                  value={source.id.toString()}
                                  className="pl-2"
                                >
                                  <div className="flex flex-col items-start text-left">
                                    <span className="flex items-center gap-1.5">
                                      {source.name}
                                      {isDefault ? (
                                        <span
                                          title={t(
                                            'serviceBackup.dialog.defaultSourceTitle'
                                          )}
                                          className="inline-flex items-center gap-0.5 text-xs text-amber-700 dark:text-amber-400"
                                        >
                                          <Star className="h-3 w-3 fill-current" />
                                          {t(
                                            'serviceBackup.dialog.defaultBadge'
                                          )}
                                        </span>
                                      ) : null}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                      {source.bucket_name}
                                      {source.bucket_path &&
                                        `/${source.bucket_path}`}
                                    </span>
                                  </div>
                                </SelectItem>
                              )
                            })}
                          </SelectContent>
                        </Select>
                        {selection === 'missing' ? (
                          <p className="text-sm font-medium text-destructive">
                            {t('serviceBackup.destinations.selectedMissing')}
                          </p>
                        ) : null}
                        <FormDescription>
                          {defaultSource
                            ? t(
                                'serviceBackup.dialog.destinationDescriptionDefault',
                                { name: defaultSource.name }
                              )
                            : t(
                                'serviceBackup.dialog.destinationDescriptionFallback'
                              )}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )
                  }}
                />
              ) : null}

              <FormField
                control={form.control}
                name="backup_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('serviceBackup.dialog.backupTypeLabel')}
                    </FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value || 'full'}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue
                            placeholder={t(
                              'serviceBackup.dialog.backupTypePlaceholder'
                            )}
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="full">
                          {t('serviceBackup.dialog.backupTypeFull')}
                        </SelectItem>
                        <SelectItem value="incremental">
                          {t('serviceBackup.dialog.backupTypeIncremental')}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      {t('serviceBackup.dialog.backupTypeDescription')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <RestartNotice gate={restartGate} />
              {restartGate.kind === 'needs-confirmation' ? (
                <FormField
                  control={form.control}
                  name="confirm_restart"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start gap-2 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value === true}
                          onCheckedChange={(checked) =>
                            field.onChange(checked === true)
                          }
                        />
                      </FormControl>
                      <FormLabel className="font-normal leading-snug">
                        {t('serviceBackup.dialog.confirmRestartLabel', {
                          serviceName,
                        })}
                      </FormLabel>
                    </FormItem>
                  )}
                />
              ) : null}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleOpenChange(false)}
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  type="submit"
                  disabled={!canSubmit || runBackupMutation.isPending}
                >
                  {runBackupMutation.isPending && (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  )}
                  {t('serviceBackup.dialog.startButton')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

/** What the backup will do to the running database, before it starts. */
function RestartNotice({ gate }: { gate: RestartGate }) {
  const { t } = useI18n()
  switch (gate.kind) {
    case 'checking':
      return <Skeleton className="h-16 w-full" />
    case 'not-needed':
      return null
    case 'unknown':
      return (
        <p className="text-sm text-muted-foreground">
          {t('serviceBackup.restart.unknown')}
        </p>
      )
    case 'needs-confirmation':
      return (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>{t('serviceBackup.restart.alertTitle')}</AlertTitle>
          <AlertDescription>{gate.reason}</AlertDescription>
        </Alert>
      )
  }
}
