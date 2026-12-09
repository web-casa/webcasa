// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  providerTestFailureMessage,
  providerTestSucceeded,
  providerTestSuccessMessage,
} from '@/lib/notification-provider-test'
import {
  getNotificationProviderOptions,
  updateNotificationEmailProviderMutation,
  updateNotificationProviderMutation,
  updateSlackProviderMutation,
  updateWebhookProviderMutation,
  testNotificationProviderMutation as testProvider2Mutation,
  deleteNotificationProviderMutation as deleteProvider2Mutation,
} from '@/api/client/@tanstack/react-query.gen'
import { revealNotificationProviderConfig } from '@/api/client/sdk.gen'
import { ProviderForm } from '@/components/monitoring/ProviderForm'
import {
  ProviderFormData,
  createProviderUpdateSchema,
  telegramConfigFromForm,
} from '@/components/monitoring/schemas'
import { useLoadProviderIntoForm } from '@/components/monitoring/provider-form-values'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { ArrowLeft, Trash2, TestTube, Loader2 } from 'lucide-react'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { PageHeader } from '@/components/layout/PageContainer'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n } from '@/i18n'

export function EditNotificationProvider() {
  const { locale, t } = useI18n()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { setBreadcrumbs } = useBreadcrumbs()
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)

  usePageTitle(t('editProvider.pageTitle'))

  // Fetch provider data
  const {
    data: provider,
    isLoading,
    error,
  } = useQuery({
    ...getNotificationProviderOptions({ path: { id: parseInt(id || '0') } }),
    enabled: !!id,
  })

  useEffect(() => {
    if (provider) {
      setBreadcrumbs([
        { label: t('nav.settings'), href: '/settings' },
        {
          label: t('addProvider.breadcrumbProviders'),
          href: '/settings/notifications',
        },
        { label: provider.name || t('editProvider.breadcrumbFallback') },
      ])
    }
  }, [setBreadcrumbs, provider, t])

  const resolver = useMemo(
    () => zodResolver(createProviderUpdateSchema(t)),
    [t]
  )

  const form = useForm<ProviderFormData>({
    resolver,
    defaultValues: {
      name: '',
      provider_type: 'email',
      config: {
        // Slack config
        webhook_url: '',
        channel: '',
        // Email config
        smtp_host: '',
        smtp_port: 587,
        use_credentials: false,
        smtp_username: '',
        password: '',
        from_name: '',
        from_address: '',
        to_addresses: [], // Array of email addresses
        tls_mode: 'Starttls', // Default TLS mode
        starttls_required: false,
        accept_invalid_certs: false,
        // Webhook config
        url: '',
        method: 'POST',
        headers: {},
        timeout_secs: 30,
      },
    },
  })

  // Newer provider data refreshes untouched fields and keeps unsaved edits.
  useLoadProviderIntoForm(provider, form)

  const previousLocaleRef = useRef(locale)
  useEffect(() => {
    if (previousLocaleRef.current === locale) return
    previousLocaleRef.current = locale
    if (Object.keys(form.formState.errors).length > 0) {
      void form.trigger()
    }
  }, [locale, form])

  // Update mutations
  const updateEmailMutation = useMutation({
    ...updateNotificationEmailProviderMutation(),
    meta: {
      errorTitle: t('notifications.providers.updateEmailError'),
    },
    onSuccess: () => {
      toast.success(t('notifications.providers.updateEmailSuccess'))
      queryClient.invalidateQueries({ queryKey: ['getNotificationProviders'] })
      navigate('/settings/notifications')
    },
  })

  const updateSlackMutation = useMutation({
    ...updateSlackProviderMutation(),
    meta: {
      errorTitle: t('notifications.providers.updateSlackError'),
    },
    onSuccess: () => {
      toast.success(t('notifications.providers.updateSlackSuccess'))
      queryClient.invalidateQueries({ queryKey: ['getNotificationProviders'] })
      navigate('/settings/notifications')
    },
  })

  const updateWebhookMutation = useMutation({
    ...updateWebhookProviderMutation(),
    meta: {
      errorTitle: t('notifications.providers.updateWebhookError'),
    },
    onSuccess: () => {
      toast.success(t('notifications.providers.updateWebhookSuccess'))
      queryClient.invalidateQueries({ queryKey: ['getNotificationProviders'] })
      navigate('/settings/notifications')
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
      queryClient.invalidateQueries({ queryKey: ['getNotificationProviders'] })
      navigate('/settings/notifications')
    },
  })

  const updateTelegramMutation = useMutation({
    ...updateNotificationProviderMutation(),
    meta: {
      errorTitle: t('notifications.providers.updateTelegramError'),
    },
    onSuccess: () => {
      toast.success(t('notifications.providers.updateTelegramSuccess'))
      queryClient.invalidateQueries({ queryKey: ['getNotificationProviders'] })
      navigate('/settings/notifications')
    },
  })

  const testMutation = useMutation({
    ...testProvider2Mutation(),
    // handleTest shows the failure with the provider's reason and a Retry
    // action; the global error toast would only add a generic duplicate.
    onError: () => {},
  })

  // Delete mutation
  const deleteMutation = useMutation({
    ...deleteProvider2Mutation(),
    meta: {
      errorTitle: t('notifications.providers.deleteError'),
    },
    onSuccess: () => {
      toast.success(t('notifications.providers.deleteSuccess'))
      queryClient.invalidateQueries({ queryKey: ['getNotificationProviders'] })
      navigate('/settings/notifications')
    },
  })

  const handleSubmit = async (data: ProviderFormData) => {
    if (!provider) return

    const shouldSendCredentials = data.config.use_credentials

    if (data.provider_type === 'slack') {
      await updateSlackMutation.mutateAsync({
        path: { id: provider.id },
        body: {
          name: data.name,
          enabled: provider.enabled,
          config: {
            webhook_url: data.config.webhook_url!,
            channel: data.config.channel ?? null,
          },
        },
      })
    } else if (data.provider_type === 'webhook') {
      await updateWebhookMutation.mutateAsync({
        path: { id: provider.id },
        body: {
          name: data.name,
          enabled: provider.enabled,
          config: {
            url: data.config.url!,
            method: data.config.method || 'POST',
            headers: (data.config.headers as Record<string, string>) || {},
            timeout_secs: data.config.timeout_secs || 30,
          },
        },
      })
    } else if (data.provider_type === 'cloudflare') {
      await updateCloudflareMutation.mutateAsync({
        path: { id: provider.id },
        body: {
          name: data.name,
          enabled: provider.enabled,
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
        path: { id: provider.id },
        body: {
          name: data.name,
          enabled: provider.enabled,
          config: telegramConfigFromForm(data.config),
        },
      })
    } else {
      await updateEmailMutation.mutateAsync({
        path: { id: provider.id },
        body: {
          name: data.name,
          enabled: provider.enabled,
          config: {
            smtp_host: data.config.smtp_host!,
            smtp_port: data.config.smtp_port!,
            username: shouldSendCredentials
              ? data.config.smtp_username || ''
              : '',
            password: shouldSendCredentials ? data.config.password || '' : '',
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
  }

  const handleRevealCredential = async (field: string) => {
    const { data } = await revealNotificationProviderConfig({
      path: {
        id: provider!.id,
        field,
      },
      throwOnError: true,
    })
    return data.value
  }

  const handleTest = async () => {
    if (!provider) return

    const toastId = toast.loading(t('notifications.providers.sendingTestToast'))
    const retry = {
      label: t('common.retry'),
      onClick: () => void handleTest(),
    }
    try {
      const result = await testMutation.mutateAsync({
        path: { id: provider.id },
      })
      if (providerTestSucceeded(result)) {
        toast.success(providerTestSuccessMessage(result, t), { id: toastId })
      } else {
        toast.error(t('notifications.providers.testFailedToast'), {
          id: toastId,
          description: providerTestFailureMessage(result, undefined, t),
          action: retry,
        })
      }
    } catch (error) {
      toast.error(t('notifications.providers.testFailedToast'), {
        id: toastId,
        description: providerTestFailureMessage(undefined, error, t),
        action: retry,
      })
    }
  }

  const handleDelete = () => {
    if (!provider) return
    deleteMutation.mutate({ path: { id: provider.id } })
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error || !provider) {
    return (
      <div className="space-y-6">
        <Alert variant="destructive">
          <AlertDescription>{t('editProvider.loadError')}</AlertDescription>
        </Alert>
        <Button
          onClick={() => navigate('/settings/notifications')}
          variant="outline"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          {t('editProvider.backToProviders')}
        </Button>
      </div>
    )
  }

  const isSubmitting =
    updateEmailMutation.isPending ||
    updateSlackMutation.isPending ||
    updateWebhookMutation.isPending ||
    updateCloudflareMutation.isPending ||
    updateTelegramMutation.isPending

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="flex items-start gap-4">
        <Button
          onClick={() => navigate('/settings/notifications')}
          variant="ghost"
          size="sm"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          {t('common.back')}
        </Button>
        <PageHeader
          className="min-w-0 flex-1"
          title={t('notifications.providers.editDialogTitle')}
          description={t('editProvider.description')}
          actions={
            <>
              <Button
                onClick={handleTest}
                variant="outline"
                disabled={testMutation.isPending}
              >
                <TestTube className="h-4 w-4 mr-2" />
                {t('notifications.providers.actionTest')}
              </Button>
              <Button
                onClick={() => setShowDeleteDialog(true)}
                variant="destructive"
                disabled={deleteMutation.isPending}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                {t('common.delete')}
              </Button>
            </>
          }
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('editProvider.configTitle')}</CardTitle>
          <CardDescription>
            {t('editProvider.configDescription', {
              type: provider.provider_type,
            })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProviderForm
            form={form}
            onSubmit={handleSubmit}
            isEdit={true}
            isLoading={isSubmitting}
            revealScopeKey={`${provider.id}:${provider.updated_at}`}
            onRevealCredential={handleRevealCredential}
          />
        </CardContent>
      </Card>

      <ConfirmDeleteDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        resourceType={t('editProvider.deleteResourceType', {
          type: provider.provider_type,
        })}
        resourceName={provider.name}
        confirmLabel={t('editProvider.deleteConfirmLabel')}
        consequences={t('editProvider.deleteConsequences')}
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  )
}
