// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { upgradeServiceMutation } from '@/api/client/@tanstack/react-query.gen'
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
import { useI18n } from '@/i18n'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, Loader2 } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import {
  createUpgradeFormSchema,
  formatMariadbUpgradeError,
  formatMysqlUpgradeError,
  formatValkeyUpgradeError,
  type UpgradeFormValues,
  getSupportedImages,
  isWalgImage,
  validateMariadbUpgradeImage,
  validateMysqlUpgradeImage,
  validateValkeyUpgradeImage,
  type UpgradeServiceDialogProps,
} from './UpgradeServiceDialog-shared'

const CUSTOM_IMAGE_VALUE = '__custom__'

export function UpgradeServiceDialog({
  open,
  onOpenChange,
  serviceId,
  serviceName,
  currentImage,
  serviceType,
  onSuccess,
}: UpgradeServiceDialogProps) {
  const { locale, t } = useI18n()
  const queryClient = useQueryClient()
  const supportedImages = getSupportedImages(serviceType, currentImage)

  const resolver = useMemo(() => zodResolver(createUpgradeFormSchema(t)), [t])

  const form = useForm<UpgradeFormValues>({
    resolver,
    defaultValues: {
      docker_image: '',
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
        [keyof UpgradeFormValues | 'root', { type?: string } | undefined]
      >
    )
      .filter(
        ([field, err]) =>
          field !== 'root' &&
          err &&
          err.type !== 'server' &&
          err.type !== 'manual'
      )
      .map(([field]) => field as keyof UpgradeFormValues)
    if (clientErrorFields.length > 0) {
      void form.trigger(clientErrorFields)
    }
  }, [locale, form])

  const selectedImage = useWatch({
    control: form.control,
    name: 'docker_image',
  })
  const imageValidationError = (() => {
    if (serviceType === 'mysql') {
      const check = validateMysqlUpgradeImage(currentImage, selectedImage)
      return check.ok ? null : formatMysqlUpgradeError(check, locale)
    }
    if (serviceType === 'valkey') {
      const check = validateValkeyUpgradeImage(currentImage, selectedImage)
      return check.ok ? null : formatValkeyUpgradeError(check, locale)
    }
    if (serviceType === 'mariadb') {
      const check = validateMariadbUpgradeImage(currentImage, selectedImage)
      return check.ok ? null : formatMariadbUpgradeError(check, locale)
    }
    return null
  })()

  // Track whether the user picked "Custom" from the select
  const isCustom =
    selectedImage !== '' &&
    !supportedImages.some((s) => s.image === selectedImage)

  const upgradeService = useMutation({
    ...upgradeServiceMutation(),
    onSuccess: () => {
      toast.success(t('serviceUpgrade.toast.upgrading', { serviceName }))
      queryClient.invalidateQueries({
        queryKey: ['get', '/external-services/:id'],
      })
      // Let the parent refetch the service detail (image, status) with its
      // own query key — the invalidate above doesn't match getServiceOptions.
      onSuccess?.()
      onOpenChange(false)
      form.reset()
    },
    onError: (error: Error) => {
      toast.error(t('serviceUpgrade.toast.failed'), {
        description:
          (error as { detail?: string }).detail ||
          error.message ||
          t('serviceUpgrade.toast.unexpectedError'),
      })
    },
  })

  const onSubmit = (values: UpgradeFormValues) => {
    if (serviceType === 'mysql') {
      const check = validateMysqlUpgradeImage(currentImage, values.docker_image)
      if (!check.ok) {
        toast.error(formatMysqlUpgradeError(check, locale))
        return
      }
    } else if (serviceType === 'valkey') {
      const check = validateValkeyUpgradeImage(
        currentImage,
        values.docker_image
      )
      if (!check.ok) {
        toast.error(formatValkeyUpgradeError(check, locale))
        return
      }
    } else if (serviceType === 'mariadb') {
      const check = validateMariadbUpgradeImage(
        currentImage,
        values.docker_image
      )
      if (!check.ok) {
        toast.error(formatMariadbUpgradeError(check, locale))
        return
      }
    }
    upgradeService.mutate({
      path: { id: serviceId },
      body: {
        docker_image: values.docker_image,
      },
    })
  }

  const handleCancel = () => {
    form.reset()
    onOpenChange(false)
  }

  // When select changes, either set the image directly or clear for custom input
  const handleSelectChange = (value: string) => {
    if (value === CUSTOM_IMAGE_VALUE) {
      form.setValue('docker_image', '', { shouldValidate: false })
    } else {
      form.setValue('docker_image', value, { shouldValidate: true })
    }
  }

  // Determine select value: if it matches a supported image show that,
  // if user typed something custom show the custom sentinel, otherwise empty
  const selectValue = supportedImages.some((s) => s.image === selectedImage)
    ? selectedImage
    : isCustom || selectedImage === ''
      ? CUSTOM_IMAGE_VALUE
      : ''

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o)
        if (!o) form.reset()
      }}
    >
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {t('serviceUpgrade.title', { serviceName })}
          </DialogTitle>
          <DialogDescription>
            {t('serviceUpgrade.description')}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {currentImage && (
              <div className="rounded-lg border bg-muted/50 p-3">
                <p className="text-sm font-medium mb-1">
                  {t('serviceUpgrade.currentImage')}
                </p>
                <code className="text-xs text-muted-foreground break-all">
                  {currentImage}
                </code>
              </div>
            )}

            <FormField
              control={form.control}
              name="docker_image"
              render={() => (
                <FormItem>
                  <FormLabel>{t('serviceUpgrade.newImageLabel')}</FormLabel>
                  <Select
                    value={selectValue}
                    onValueChange={handleSelectChange}
                    disabled={upgradeService.isPending}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue
                          placeholder={t(
                            'serviceUpgrade.selectImagePlaceholder'
                          )}
                        />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {supportedImages.map((img) => (
                        <SelectItem
                          key={img.image}
                          value={img.image}
                          disabled={currentImage === img.image}
                        >
                          {currentImage === img.image
                            ? t('serviceUpgrade.imageOptionCurrent', {
                                label: img.label,
                              })
                            : img.label}
                        </SelectItem>
                      ))}
                      <SelectItem value={CUSTOM_IMAGE_VALUE}>
                        {t('serviceUpgrade.customImageOption')}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    {serviceType === 'postgres'
                      ? t('serviceUpgrade.walgDescriptionPostgres')
                      : t('serviceUpgrade.walgDescription')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {selectValue === CUSTOM_IMAGE_VALUE && (
              <FormField
                control={form.control}
                name="docker_image"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input
                        placeholder={t('serviceUpgrade.customImagePlaceholder')}
                        {...field}
                        disabled={upgradeService.isPending}
                        autoFocus
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {imageValidationError && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 flex gap-2"
              >
                <AlertCircle className="h-4 w-4 text-destructive mt-0.5 flex-shrink-0" />
                <p className="text-xs text-destructive">
                  {imageValidationError}
                </p>
              </div>
            )}

            {!isWalgImage(currentImage) && isWalgImage(selectedImage) && (
                <div className="rounded-lg border border-blue-500/20 bg-blue-500/10 p-3 flex gap-2">
                  <AlertCircle className="h-4 w-4 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-blue-700 dark:text-blue-300">
                    {t('serviceUpgrade.walgUpgradeBanner')}
                  </p>
                </div>
              )}

            <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/10 p-3 flex gap-2">
              <AlertCircle className="h-4 w-4 text-yellow-600 dark:text-yellow-500 mt-0.5 flex-shrink-0" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                  {t('serviceUpgrade.importantTitle')}
                </p>
                <p className="text-xs text-yellow-700 dark:text-yellow-300">
                  {t('serviceUpgrade.importantDescription')}
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={handleCancel}
                disabled={upgradeService.isPending}
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="submit"
                disabled={
                  upgradeService.isPending ||
                  !selectedImage ||
                  imageValidationError !== null
                }
              >
                {upgradeService.isPending && (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                )}
                {t('serviceUpgrade.submit')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
