// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

'use client'

import {
  deleteNotificationProviderMutation as deleteProviderSafelyMutation,
  listNotificationProvidersOptions,
  testNotificationProviderMutation as testProviderMutation,
  updateNotificationEmailProviderMutation,
  updateNotificationProviderMutation,
  updateSlackProviderMutation,
  updateWebhookProviderMutation,
} from '@/api/client/@tanstack/react-query.gen'
import { revealNotificationProviderConfig } from '@/api/client/sdk.gen'
import { NotificationProviderResponse } from '@/api/client/types.gen'
import { Button } from '@/components/ui/button'
import { CreateActionButton } from '@/components/ui/create-action-button'
import { fmtDateTime, fmtRelativeTime } from '@temps-sdk/ds'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { AdminOnlyNote } from '@/components/ui/admin-only-note'
import { EmptyState } from '@/components/ui/empty-state'
import { ReadFailure } from '@/components/ui/read-failure'
import { Skeleton } from '@/components/ui/skeleton'
import { useCurrentUserRole } from '@/hooks/useCurrentUserRole'
import { useIsInstanceAdmin } from '@/hooks/useIsInstanceAdmin'
import { isForbiddenRead } from '@/lib/read-failure'
import { Switch } from '@/components/ui/switch'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Bell, EllipsisVertical } from 'lucide-react'
import { useNavigate } from 'react-router'
import { withReturnTo } from '@/lib/safe-return-to'
import { useEffect, useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { useI18n, type TranslateFn } from '@/i18n'
import {
  providerTestFailureMessage,
  providerTestSucceeded,
  providerTestSuccessMessage,
} from '@/lib/notification-provider-test'
import { ProviderForm } from './ProviderForm'
import { NotificationProviderIcon } from './NotificationProviderIcon'
import {
  ProviderFormData,
  createProviderUpdateSchema,
  telegramConfigFromForm,
} from './schemas'

interface ExtendedNotificationProvider extends NotificationProviderResponse {
  provider_type: 'email' | 'slack' | 'webhook' | 'cloudflare' | 'telegram'
  config: {
    // Slack config
    webhook_url?: string
    channel?: string
    slack_username?: string

    // Email config
    smtp_host?: string
    smtp_port?: number
    username?: string
    password?: string
    from_address?: string
    from_name?: string
    to_addresses?: string[]

    // Webhook config
    url?: string
    method?: 'POST' | 'PUT' | 'PATCH'
    headers?: Record<string, string>
    timeout_secs?: number

    // Cloudflare config
    account_id?: string
    api_token?: string

    // Telegram config
    bot_token?: string
    chat_id?: string
    message_thread_id?: number | null
  }
}

/** Where a Telegram provider posts, as shown in the providers list. */
function telegramDestination(
  config: ExtendedNotificationProvider['config'] | undefined,
  t: TranslateFn
): string {
  if (!config?.chat_id) return t('notifications.providers.telegramNoChat')
  return config.message_thread_id
    ? t('notifications.providers.telegramChatTopic', {
        chatId: config.chat_id,
        topicId: config.message_thread_id,
      })
    : t('notifications.providers.telegramChat', { chatId: config.chat_id })
}

interface ProvidersManagementProps {
  /** Forwarded to the add-provider wizard so it returns to the task. */
  returnTo?: string | null
}

export function ProvidersManagement({
  returnTo = null,
}: ProvidersManagementProps = {}) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const addProviderHref = withReturnTo('/settings/notifications/new', returnTo)
  const [editingProvider, setEditingProvider] =
    useState<ExtendedNotificationProvider | null>(null)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)

  const {
    data: providers,
    isLoading,
    error: providersError,
    isFetching,
    refetch,
  } = useQuery({
    ...listNotificationProvidersOptions(),
  })
  // Creating a provider is offered to administrators only; for anyone else it
  // would just lead to a refusal.
  const canManageProviders = useIsInstanceAdmin()
  const currentRole = useCurrentUserRole()

  const updateEmailMutation = useMutation({
    ...updateNotificationEmailProviderMutation(),
    meta: {
      errorTitle: t('notifications.providers.updateEmailError'),
    },
    onSuccess: () => {
      toast.success(t('notifications.providers.updateEmailSuccess'))
      setIsEditDialogOpen(false)
      setEditingProvider(null)
      refetch()
    },
  })

  const updateSlackMutation = useMutation({
    ...updateSlackProviderMutation(),
    meta: {
      errorTitle: t('notifications.providers.updateSlackError'),
    },
    onSuccess: () => {
      toast.success(t('notifications.providers.updateSlackSuccess'))
      setIsEditDialogOpen(false)
      setEditingProvider(null)
      refetch()
    },
  })

  const updateWebhookMutation = useMutation({
    ...updateWebhookProviderMutation(),
    meta: {
      errorTitle: t('notifications.providers.updateWebhookError'),
    },
    onSuccess: () => {
      toast.success(t('notifications.providers.updateWebhookSuccess'))
      setIsEditDialogOpen(false)
      setEditingProvider(null)
      refetch()
    },
  })

  // Cloudflare uses the generic notification-provider endpoint (provider_type
  // + opaque config) rather than a dedicated typed mutation.
  const updateCloudflareMutation = useMutation({
    ...updateNotificationProviderMutation(),
    meta: {
      errorTitle: t('notifications.providers.updateCloudflareError'),
    },
    onSuccess: () => {
      toast.success(t('notifications.providers.updateCloudflareSuccess'))
      setIsEditDialogOpen(false)
      setEditingProvider(null)
      refetch()
    },
  })

  const updateTelegramMutation = useMutation({
    ...updateNotificationProviderMutation(),
    meta: {
      errorTitle: t('notifications.providers.updateTelegramError'),
    },
    onSuccess: () => {
      toast.success(t('notifications.providers.updateTelegramSuccess'))
      setIsEditDialogOpen(false)
      setEditingProvider(null)
      refetch()
    },
  })

  const toggleEnabledMutation = useMutation({
    ...updateNotificationProviderMutation(),
    meta: {
      errorTitle: t('notifications.providers.toggleError'),
    },
    onSuccess: () => {
      toast.success(t('notifications.providers.toggleSuccess'))
      refetch()
    },
  })

  const deleteMutation = useMutation({
    ...deleteProviderSafelyMutation(),
    meta: {
      errorTitle: t('notifications.providers.deleteError'),
    },
    onSuccess: () => {
      toast.success(t('notifications.providers.deleteSuccess'))
      refetch()
    },
  })

  const testMutation = useMutation({
    ...testProviderMutation(),
    // handleTest shows the failure with the provider's reason and a Retry
    // action; the global error toast would only add a generic duplicate.
    onError: () => {},
  })

  const editResolver = useMemo(
    () => zodResolver(createProviderUpdateSchema(t)),
    [t]
  )

  const editForm = useForm<ProviderFormData>({
    resolver: editResolver,
    defaultValues: {
      name: '',
      provider_type: 'email',
      config: {},
    },
  })

  useEffect(() => {
    const errors = editForm.formState.errors
    if (Object.keys(errors).length > 0) {
      void editForm.trigger()
    }
    // Re-validate only when errors already exist so language switch translates
    // validation messages without clearing typed inputs.
  }, [locale, editForm])

  const onEditSubmit = async (data: ProviderFormData) => {
    if (!editingProvider) return

    try {
      if (data.provider_type === 'slack') {
        await updateSlackMutation.mutateAsync({
          path: { id: editingProvider.id },
          body: {
            name: data.name,
            enabled: editingProvider.enabled,
            config: {
              webhook_url: data.config.webhook_url!,
              channel: data.config.channel ?? null,
            },
          },
        })
      } else if (data.provider_type === 'webhook') {
        await updateWebhookMutation.mutateAsync({
          path: { id: editingProvider.id },
          body: {
            name: data.name,
            enabled: editingProvider.enabled,
            config: {
              url: data.config.url!,
              method: data.config.method || 'POST',
              headers: (data.config.headers || {}) as Record<string, string>,
              timeout_secs: data.config.timeout_secs || 30,
            },
          },
        })
      } else if (data.provider_type === 'cloudflare') {
        await updateCloudflareMutation.mutateAsync({
          path: { id: editingProvider.id },
          body: {
            name: data.name,
            enabled: editingProvider.enabled,
            config: {
              account_id: data.config.account_id!,
              api_token: data.config.api_token!,
              from_address: data.config.from_address!,
              from_name: data.config.from_name || undefined,
              to_addresses: data.config.to_addresses!,
            },
          },
        })
      } else if (data.provider_type === 'telegram') {
        await updateTelegramMutation.mutateAsync({
          path: { id: editingProvider.id },
          body: {
            name: data.name,
            enabled: editingProvider.enabled,
            config: telegramConfigFromForm(data.config),
          },
        })
      } else {
        await updateEmailMutation.mutateAsync({
          path: { id: editingProvider.id },
          body: {
            name: data.name,
            enabled: editingProvider.enabled,
            config: {
              smtp_host: data.config.smtp_host!,
              smtp_port: data.config.smtp_port!,
              username: data.config.use_credentials
                ? data.config.smtp_username || ''
                : '',
              password: data.config.use_credentials
                ? data.config.password || ''
                : '',
              from_address: data.config.from_address!,
              to_addresses: data.config.to_addresses!,
              from_name: data.config.from_name || undefined,
              tls_mode: data.config.tls_mode || undefined,
              starttls_required: data.config.starttls_required,
              accept_invalid_certs: data.config.accept_invalid_certs,
            },
          },
        })
      }
    } catch {
      // The mutation's error handler already shows the failure toast; the
      // rejection must not escape react-hook-form's submit handler as an
      // unhandled promise rejection.
    }
  }

  const handleRevealCredential = async (field: string) => {
    if (!editingProvider) {
      throw new Error(t('notifications.providers.noSelectedError'))
    }

    const { data } = await revealNotificationProviderConfig({
      path: {
        id: editingProvider.id,
        field,
      },
      throwOnError: true,
    })
    return data.value
  }

  const [providerToDelete, setProviderToDelete] =
    useState<ExtendedNotificationProvider | null>(null)

  // `mutate`, not `mutateAsync`: a failed delete is reported by the mutation's
  // error handler and must not also surface as an unhandled rejection.
  const handleConfirmDelete = () => {
    if (!providerToDelete) return
    deleteMutation.mutate({ path: { id: providerToDelete.id } })
    setProviderToDelete(null)
  }

  const handleTest = async (provider: ExtendedNotificationProvider) => {
    const toastId = toast.loading(t('notifications.providers.sendingTestToast'))
    const retry = {
      label: t('common.retry'),
      onClick: () => void handleTest(provider),
    }
    try {
      const result = await testMutation.mutateAsync({
        path: { id: provider.id },
      })
      if (providerTestSucceeded(result)) {
        toast.success(providerTestSuccessMessage(result), { id: toastId })
      } else {
        toast.error(t('notifications.providers.testFailedToast'), {
          id: toastId,
          description: providerTestFailureMessage(result),
          action: retry,
        })
      }
    } catch (error) {
      toast.error(t('notifications.providers.testFailedToast'), {
        id: toastId,
        description: providerTestFailureMessage(undefined, error),
        action: retry,
      })
    }
  }

  const handleEdit = (provider: ExtendedNotificationProvider) => {
    navigate(`/settings/notifications/${provider.id}`)
  }

  const handleToggleEnabled = (provider: ExtendedNotificationProvider) => {
    toggleEnabledMutation.mutate({
      path: { id: provider.id },
      body: {
        name: provider.name,
        enabled: !provider.enabled,
      },
    })
  }

  const hasProviders = useMemo(
    () => providers && providers.length > 0,
    [providers]
  )
  const watchedProviderType = useWatch({
    control: editForm.control,
    name: 'provider_type',
  })
  const isLoadingProviderType = useMemo(
    () =>
      watchedProviderType === 'email'
        ? updateEmailMutation.isPending
        : watchedProviderType === 'slack'
          ? updateSlackMutation.isPending
          : watchedProviderType === 'cloudflare'
            ? updateCloudflareMutation.isPending
            : watchedProviderType === 'telegram'
              ? updateTelegramMutation.isPending
              : updateWebhookMutation.isPending,
    [
      watchedProviderType,
      updateEmailMutation.isPending,
      updateSlackMutation.isPending,
      updateCloudflareMutation.isPending,
      updateTelegramMutation.isPending,
      updateWebhookMutation.isPending,
    ]
  )
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          {t('notifications.providers.description')}
        </p>
        {/* Only one of this and the empty-state button is ever mounted, so
            the `N` shortcut is registered exactly once either way. */}
        {hasProviders && canManageProviders && (
          <CreateActionButton
            onClick={() => navigate(addProviderHref)}
            label={t('notifications.providers.addProvider')}
          />
        )}
      </div>

      {!canManageProviders && (
        <AdminOnlyNote
          action={t('notifications.providers.adminAction')}
          role={currentRole}
        />
      )}

      {providersError && !hasProviders ? (
        // A failed or refused read is not an empty list: it must not claim no
        // provider exists and invite the user to add one.
        <ReadFailure
          resource={t('notifications.providers.readFailureResource')}
          error={providersError}
          onRetry={
            isForbiddenRead(providersError) ? undefined : () => void refetch()
          }
          retrying={isFetching}
        />
      ) : isLoading ? (
        <div
          role="status"
          aria-label={t('notifications.providers.loadingAria')}
          className="space-y-3 rounded-lg border p-4"
        >
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </div>
      ) : !hasProviders ? (
        <EmptyState
          size="compact"
          icon={Bell}
          title={t('notifications.providers.emptyTitle')}
          description={t('notifications.providers.emptyDescription')}
          action={
            canManageProviders ? (
              <CreateActionButton
                onClick={() => navigate(addProviderHref)}
                label={t('notifications.providers.addProvider')}
              />
            ) : undefined
          }
        />
      ) : (
        <ul
          aria-label={t('notifications.providers.listAria')}
          className="divide-y rounded-lg border"
        >
          {providers?.map((provider) => {
            const typedProvider = provider as ExtendedNotificationProvider
            const config = typedProvider.config
            const destination =
              provider.provider_type === 'email' ||
              provider.provider_type === 'cloudflare'
                ? config?.from_address
                  ? t('notifications.providers.fromAddress', {
                      address: config.from_address,
                    })
                  : t('notifications.providers.noSenderAddress')
                : provider.provider_type === 'telegram'
                  ? telegramDestination(config, t)
                  : provider.provider_type === 'slack'
                    ? config?.channel && config.channel !== '***'
                      ? config.channel
                      : config?.webhook_url
                        ? t('notifications.providers.webhookConfigured')
                        : t('notifications.providers.noWebhookConfigured')
                    : config?.url
                      ? t('notifications.providers.webhookConfigured')
                      : t('notifications.providers.noWebhookConfigured')
            return (
              <li
                key={provider.id}
                className="flex flex-wrap items-start gap-4 p-4 sm:items-center sm:p-5"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted">
                  <NotificationProviderIcon provider={provider.provider_type} />
                </span>
                <div className="min-w-0 flex-1 basis-48 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h3 className="text-sm font-medium">{provider.name}</h3>
                    <span className="text-xs text-muted-foreground capitalize">
                      {provider.provider_type}
                    </span>
                  </div>
                  <p className="break-words text-sm text-muted-foreground">
                    {destination}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {Array.isArray(config?.to_addresses) &&
                      config.to_addresses.length > 0 && (
                        <span>
                          {config.to_addresses.length === 1
                            ? t('notifications.providers.recipientOne', {
                                count: config.to_addresses.length,
                              })
                            : t('notifications.providers.recipientOther', {
                                count: config.to_addresses.length,
                              })}
                        </span>
                      )}
                    {t('notifications.providers.updatedPrefix')}
                    <time
                      dateTime={new Date(provider.updated_at).toISOString()}
                      title={fmtDateTime(provider.updated_at)}
                    >
                      {fmtRelativeTime(provider.updated_at)}
                    </time>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="text-xs text-muted-foreground">
                    {provider.enabled
                      ? t('notifications.providers.enabled')
                      : t('notifications.providers.disabled')}
                  </span>
                  <Switch
                    aria-label={t('notifications.providers.enableAria', {
                      name: provider.name,
                    })}
                    checked={provider.enabled}
                    onCheckedChange={() => handleToggleEnabled(typedProvider)}
                    disabled={toggleEnabledMutation.isPending}
                    className="data-[state=checked]:bg-primary"
                  />
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        aria-label={t('notifications.providers.actionsAria', {
                          name: provider.name,
                        })}
                      >
                        <EllipsisVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => handleEdit(typedProvider)}
                      >
                        {t('common.edit')}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => handleTest(typedProvider)}
                      >
                        {t('notifications.providers.actionTest')}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive"
                        onClick={() => setProviderToDelete(typedProvider)}
                      >
                        {t('common.delete')}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>
              {t('notifications.providers.editDialogTitle')}
            </DialogTitle>
            <DialogDescription>
              {t('notifications.providers.editDialogDescription')}
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto">
            <ProviderForm
              form={editForm}
              onSubmit={onEditSubmit}
              isEdit
              isLoading={isLoadingProviderType}
              revealScopeKey={`${editingProvider?.id}:${editingProvider?.updated_at}`}
              onRevealCredential={handleRevealCredential}
            />
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDeleteDialog
        open={providerToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setProviderToDelete(null)
        }}
        resourceType={t('notifications.providers.deleteResourceType')}
        resourceName={providerToDelete?.name ?? ''}
        consequences={t('notifications.providers.deleteConsequences')}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
