// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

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
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useI18n, type TranslateFn } from '@/i18n'
import { startPgUpgrade, type PgUpgrade } from '@/lib/pg-upgrades'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

/**
 * Supported upgrade targets keyed by current major version. Each entry is a
 * single-hop upgrade — CNPG-style orchestration only supports strictly
 * increasing major versions and refuses cross-OS-family upgrades.
 */
const UPGRADE_TARGETS: Record<
  string,
  { version: string; image: string; label: string }[]
> = {
  '16': [
    {
      version: '17',
      image: 'postgres:17-bookworm',
      label: 'PostgreSQL 17 (bookworm)',
    },
  ],
  '17': [
    {
      version: '18',
      image: 'postgres:18-bookworm',
      label: 'PostgreSQL 18 (bookworm)',
    },
  ],
}

const IMAGE_VERSION_RE = /(?:^|:)(?:pg)?(\d{2})(?:[-.]|$)/i

function parsePostgresMajor(image: string): string | null {
  const m = image.match(IMAGE_VERSION_RE)
  return m ? m[1] : null
}

function detectOsFamily(
  image: string
): 'alpine' | 'bookworm' | 'bullseye' | 'unknown' {
  const lower = image.toLowerCase()
  if (lower.includes('alpine')) return 'alpine'
  if (lower.includes('bookworm')) return 'bookworm'
  if (lower.includes('bullseye')) return 'bullseye'
  return 'unknown'
}

function createMajorUpgradeSchema(t: TranslateFn) {
  return z.object({
    from_version: z.string().min(1),
    to_version: z.string().min(1),
    from_image: z.string().min(1),
    to_image: z
      .string()
      .min(1, t('majorUpgrade.dialog.validation.targetImageRequired')),
  })
}

type FormValues = z.infer<ReturnType<typeof createMajorUpgradeSchema>>

interface MajorUpgradeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  serviceId: number
  serviceName: string
  currentImage: string
}

export function MajorUpgradeDialog({
  open,
  onOpenChange,
  serviceId,
  serviceName,
  currentImage,
}: MajorUpgradeDialogProps) {
  const { locale, t } = useI18n()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const fromVersion = useMemo(
    () => parsePostgresMajor(currentImage) ?? '',
    [currentImage]
  )
  const fromOs = useMemo(() => detectOsFamily(currentImage), [currentImage])

  const candidates = UPGRADE_TARGETS[fromVersion] ?? []

  const resolver = useMemo(() => zodResolver(createMajorUpgradeSchema(t)), [t])

  const form = useForm<FormValues>({
    resolver,
    defaultValues: {
      from_version: fromVersion,
      to_version: candidates[0]?.version ?? '',
      from_image: currentImage,
      to_image: candidates[0]?.image ?? '',
    },
  })

  const errorsRef = useRef(form.formState.errors)
  useEffect(() => {
    errorsRef.current = form.formState.errors
  })

  const previousLocaleRef = useRef(locale)
  useEffect(() => {
    if (previousLocaleRef.current === locale) return
    previousLocaleRef.current = locale
    const clientErrorFields = (
      Object.entries(errorsRef.current) as Array<
        [keyof FormValues | 'root', { type?: string } | undefined]
      >
    )
      .filter(
        ([field, err]) =>
          field !== 'root' &&
          err &&
          err.type !== 'server' &&
          err.type !== 'manual'
      )
      .map(([field]) => field as keyof FormValues)
    if (clientErrorFields.length > 0) {
      void form.trigger(clientErrorFields)
    }
  }, [locale, form])

  // Re-seed form when the dialog opens against a different service
  useEffect(() => {
    if (open) {
      form.reset({
        from_version: fromVersion,
        to_version: candidates[0]?.version ?? '',
        from_image: currentImage,
        to_image: candidates[0]?.image ?? '',
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, currentImage])

  const toImage = useWatch({ control: form.control, name: 'to_image' })
  const toOs = useMemo(() => detectOsFamily(toImage), [toImage])
  const osMismatch =
    fromOs !== 'unknown' && toOs !== 'unknown' && fromOs !== toOs
  const fromOsLabel =
    fromOs === 'unknown' ? t('majorUpgrade.dialog.osUnknown') : fromOs
  const toOsLabel =
    toOs === 'unknown' ? t('majorUpgrade.dialog.osUnknown') : toOs

  const startMutation = useMutation({
    mutationFn: (values: FormValues) =>
      startPgUpgrade(serviceId, {
        from_version: values.from_version,
        to_version: values.to_version,
        from_image: values.from_image,
        to_image: values.to_image,
      }),
    onSuccess: (upgrade: PgUpgrade) => {
      toast.success(t('majorUpgrade.dialog.toast.started', { serviceName }))
      queryClient.invalidateQueries({ queryKey: ['pg-upgrades', serviceId] })
      onOpenChange(false)
      navigate(`/storage/${serviceId}/upgrades/${upgrade.id}`)
    },
    onError: (error: Error) => {
      toast.error(t('majorUpgrade.dialog.toast.startFailed'), {
        description:
          error.message ?? t('majorUpgrade.dialog.toast.unexpectedError'),
      })
    },
  })

  const onSelectTarget = (versionKey: string) => {
    const match = candidates.find((c) => c.version === versionKey)
    if (!match) return
    form.setValue('to_version', match.version, { shouldValidate: true })
    form.setValue('to_image', match.image, { shouldValidate: true })
  }

  const disableSubmit =
    startMutation.isPending ||
    !fromVersion ||
    candidates.length === 0 ||
    osMismatch

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] max-w-[540px] max-h-[90vh] overflow-y-auto sm:w-full">
        <DialogHeader>
          <DialogTitle className="text-base sm:text-lg break-words">
            {t('majorUpgrade.dialog.title', { serviceName })}
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">
            {t('majorUpgrade.dialog.description')}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit((v) => startMutation.mutate(v))}
            className="space-y-4"
          >
            <div className="rounded-lg border bg-muted/50 p-3 space-y-1">
              <p className="text-sm font-medium">
                {t('majorUpgrade.dialog.currentImage')}
              </p>
              <code className="text-xs text-muted-foreground break-all">
                {currentImage || t('majorUpgrade.dialog.unknownImage')}
              </code>
              {fromVersion ? (
                <p className="text-xs text-muted-foreground">
                  {t('majorUpgrade.dialog.detectedVersion', {
                    version: fromVersion,
                    os: fromOsLabel,
                  })}
                </p>
              ) : (
                <p className="text-xs text-destructive">
                  {t('majorUpgrade.dialog.detectFailed')}
                </p>
              )}
            </div>

            {candidates.length === 0 && fromVersion ? (
              <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/10 p-3 flex gap-2">
                <AlertTriangle className="h-4 w-4 text-yellow-600 mt-0.5" />
                <p className="text-xs text-yellow-800 dark:text-yellow-200">
                  {t('majorUpgrade.dialog.noSupportedTargets', {
                    version: fromVersion,
                  })}
                </p>
              </div>
            ) : null}

            <FormField
              control={form.control}
              name="to_version"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('majorUpgrade.dialog.targetVersionLabel')}
                  </FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={onSelectTarget}
                    disabled={
                      startMutation.isPending || candidates.length === 0
                    }
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue
                          placeholder={t(
                            'majorUpgrade.dialog.targetVersionPlaceholder'
                          )}
                        />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {candidates.map((c) => (
                        <SelectItem key={c.version} value={c.version}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    {t('majorUpgrade.dialog.targetVersionDescription')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="to_image"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('majorUpgrade.dialog.targetImageLabel')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      disabled={startMutation.isPending}
                      placeholder="postgres:17-bookworm"
                    />
                  </FormControl>
                  <FormDescription>
                    {t('majorUpgrade.dialog.targetImageDescription')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {osMismatch ? (
              <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 flex gap-2">
                <AlertTriangle className="h-4 w-4 text-red-600 mt-0.5" />
                <p className="text-xs text-red-700 dark:text-red-300">
                  {t('majorUpgrade.dialog.osMismatch', {
                    fromOs: fromOsLabel,
                    toOs: toOsLabel,
                  })}
                </p>
              </div>
            ) : null}

            <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/10 p-3 flex gap-2">
              <AlertTriangle className="h-4 w-4 text-yellow-600 mt-0.5" />
              <div className="space-y-1 text-xs">
                <p className="font-medium text-yellow-800 dark:text-yellow-200">
                  {t('majorUpgrade.dialog.whatHappensNext')}
                </p>
                <ul className="list-disc pl-4 space-y-0.5 text-yellow-700 dark:text-yellow-300">
                  <li>{t('majorUpgrade.dialog.stepBackup')}</li>
                  <li>{t('majorUpgrade.dialog.stepSnapshot')}</li>
                  <li>{t('majorUpgrade.dialog.stepUpgrade')}</li>
                  <li>{t('majorUpgrade.dialog.stepRetain')}</li>
                </ul>
              </div>
            </div>

            <DialogFooter className="gap-2 flex-col sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={startMutation.isPending}
                className="w-full sm:w-auto"
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="submit"
                disabled={disableSubmit}
                className="w-full sm:w-auto"
              >
                {startMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : null}
                {t('majorUpgrade.dialog.startUpgrade')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
