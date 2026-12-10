// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  getServiceQueryKey,
  migrateS3ServiceMutation,
} from '@/api/client/@tanstack/react-query.gen'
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
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n, type TranslateFn } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import { serverDatabasesQuery } from '@/lib/server-databases'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

const S3_SOURCE_TYPES = ['s3', 'blob', 'rustfs']

function createMigrateFormSchema(t: TranslateFn) {
  return z.object({
    source_service_id: z
      .string()
      .min(1, t('serviceMigrateS3.validation.sourceRequired')),
  })
}

type MigrateFormValues = z.infer<ReturnType<typeof createMigrateFormSchema>>

interface MigrateS3DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The service that receives the data. */
  serviceId: number
  serviceName: string
  onSuccess?: () => void
}

/**
 * Copies every bucket of another S3 service into this one. Switching engines
 * is "create the new service, migrate, then repoint" — this is the middle step.
 */
export function MigrateS3Dialog({
  open,
  onOpenChange,
  serviceId,
  serviceName,
  onSuccess,
}: MigrateS3DialogProps) {
  const { t, tPlural, locale } = useI18n()
  const queryClient = useQueryClient()
  const resolver = useMemo(() => zodResolver(createMigrateFormSchema(t)), [t])
  const form = useForm<MigrateFormValues>({
    resolver,
    defaultValues: { source_service_id: '' },
  })

  // Re-validate only already-errored client fields on live locale switches so
  // validation messages update in place without clearing user selections.
  const errorsRef = useRef(form.formState.errors)
  useEffect(() => {
    errorsRef.current = form.formState.errors
  })
  const triggerValidation = form.trigger
  useEffect(() => {
    const err = errorsRef.current.source_service_id
    if (err && err.type !== 'server' && err.type !== 'manual') {
      void triggerValidation('source_service_id')
    }
  }, [locale, triggerValidation])

  // Every page is read: a source beyond the first page must be selectable.
  const { data: services, isPending: isLoadingServices } = useQuery({
    ...serverDatabasesQuery(),
    enabled: open,
  })
  const sources = (services ?? []).filter(
    (candidate) =>
      candidate.id !== serviceId &&
      S3_SOURCE_TYPES.includes(candidate.service_type) &&
      candidate.node_id == null
  )

  const migrate = useMutation({
    ...migrateS3ServiceMutation(),
    onSuccess: (report) => {
      toast.success(
        tPlural(
          report.buckets.length,
          'serviceMigrateS3.toast.copiedOne',
          'serviceMigrateS3.toast.copiedOther',
          { count: report.buckets.length, serviceName }
        ),
        {
          description: t('serviceMigrateS3.toast.copiedDescription', {
            sourceBackend: report.source_backend,
            targetBackend: report.target_backend,
          }),
        }
      )
      queryClient.invalidateQueries({
        queryKey: getServiceQueryKey({ path: { id: serviceId } }),
      })
      onSuccess?.()
      onOpenChange(false)
      form.reset()
    },
    onError: (error) => {
      toast.error(t('serviceMigrateS3.toast.failedTitle'), {
        description: problemDetail(
          error,
          t('serviceMigrateS3.toast.failedFallback')
        ),
      })
    },
  })

  const onSubmit = (values: MigrateFormValues) => {
    migrate.mutate({
      path: { id: serviceId },
      body: { source_service_id: Number(values.source_service_id) },
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (!next) form.reset()
      }}
    >
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {t('serviceMigrateS3.title', { serviceName })}
          </DialogTitle>
          <DialogDescription>
            {t('serviceMigrateS3.description', { serviceName })}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="source_service_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('serviceMigrateS3.copyFromLabel')}</FormLabel>
                  {isLoadingServices ? (
                    <Skeleton className="h-10 w-full" />
                  ) : (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={sources.length === 0}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue
                            placeholder={
                              sources.length === 0
                                ? t('serviceMigrateS3.noOtherSourcePlaceholder')
                                : t('serviceMigrateS3.selectServicePlaceholder')
                            }
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {sources.map((source) => (
                          <SelectItem key={source.id} value={String(source.id)}>
                            {source.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <FormDescription>
                    {t('serviceMigrateS3.copyFromDescription')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={migrate.isPending}>
                {migrate.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {t('serviceMigrateS3.submitButton')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
