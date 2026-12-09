// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  createNotificationEmailProviderMutation,
  createNotificationProviderMutation,
  createSlackProviderMutation,
  createWebhookProviderMutation,
  testNotificationProviderMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type { NotificationProviderResponse } from '@/api/client/types.gen'
import { Button, Callout, Status, Wizard, useUrlState } from '@temps-sdk/ds'
import { Badge } from '@/components/ui/badge'

import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n, type TranslationKey } from '@/i18n'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, MoreHorizontal } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { NotificationProviderIcon } from '@/components/monitoring/NotificationProviderIcon'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import {
  providerTestFailureMessage,
  providerTestSucceeded,
  providerTestSuccessMessage,
} from '@/lib/notification-provider-test'
import { ProviderForm } from '@/components/monitoring/ProviderForm'
import {
  ProviderFormData,
  createProviderSchema,
  telegramConfigFromForm,
} from '@/components/monitoring/schemas'
import { returnNavigation, safeReturnTo } from '@/lib/safe-return-to'
import { cn } from '@/lib/utils'

type Step = 'provider-type' | 'configuration' | 'complete'
type ProviderType =
  'email' | 'slack' | 'webhook' | 'cloudflare' | 'telegram' | 'coming-soon'

interface ProviderOption {
  id: ProviderType
  nameKey: TranslationKey
  descriptionKey: TranslationKey
  icon: React.ReactNode
  available: boolean
}

const providerLabelKeys: Partial<Record<ProviderType, TranslationKey>> = {
  email: 'providerForm.typeEmail',
  slack: 'providerForm.typeSlack',
  webhook: 'providerForm.typeWebhook',
  cloudflare: 'providerForm.typeCloudflare',
  telegram: 'providerForm.typeTelegram',
}

const providerOptions: ProviderOption[] = [
  {
    id: 'email',
    nameKey: 'providerForm.typeEmail',
    descriptionKey: 'addProvider.emailDesc',
    icon: <NotificationProviderIcon provider="email" className="size-6" />,
    available: true,
  },
  {
    id: 'slack',
    nameKey: 'providerForm.typeSlack',
    descriptionKey: 'addProvider.slackDesc',
    icon: <NotificationProviderIcon provider="slack" className="size-6" />,
    available: true,
  },
  {
    id: 'webhook',
    nameKey: 'providerForm.typeWebhook',
    descriptionKey: 'addProvider.webhookDesc',
    icon: <NotificationProviderIcon provider="webhook" className="size-6" />,
    available: true,
  },
  {
    id: 'cloudflare',
    nameKey: 'providerForm.typeCloudflare',
    descriptionKey: 'addProvider.cloudflareDesc',
    icon: <NotificationProviderIcon provider="cloudflare" className="size-6" />,
    available: true,
  },
  {
    id: 'telegram',
    nameKey: 'providerForm.typeTelegram',
    descriptionKey: 'addProvider.telegramDesc',
    icon: <NotificationProviderIcon provider="telegram" className="size-6" />,
    available: true,
  },
  {
    id: 'coming-soon',
    nameKey: 'addProvider.comingSoonName',
    descriptionKey: 'addProvider.comingSoonDesc',
    icon: <MoreHorizontal className="h-6 w-6" />,
    available: false,
  },
]

export function AddNotificationProvider() {
  const { locale, t } = useI18n()
  const navigate = useNavigate()
  const { setBreadcrumbs } = useBreadcrumbs()
  const { get, patch } = useUrlState<'step' | 'provider' | 'returnTo'>()
  // Set when a task (e.g. an alert rule form) sent the user here to add a
  // provider first; finishing or cancelling goes back to that task.
  const returnTo = safeReturnTo(get('returnTo'))
  const selectedProvider =
    providerOptions.find(
      (option) => option.available && option.id === get('provider')
    )?.id ?? null
  const [createdProvider, setCreatedProvider] =
    useState<NotificationProviderResponse | null>(null)
  const complete = createdProvider !== null
  const currentStep: Step = complete
    ? 'complete'
    : selectedProvider && get('step') === 'configuration'
      ? 'configuration'
      : 'provider-type'
  const setCurrentStep = (step: Exclude<Step, 'complete'>) => patch({ step })
  const onProviderCreated =
    (message: string) => (provider: NotificationProviderResponse) => {
      setCreatedProvider(provider)
      toast.success(message)
    }

  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    headingRef.current?.focus()
  }, [currentStep])

  usePageTitle(t('addProvider.pageTitle'))

  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.settings'), href: '/settings' },
      {
        label: t('addProvider.breadcrumbProviders'),
        href: '/settings/notifications',
      },
      { label: t('providerForm.createSubmit') },
    ])
  }, [setBreadcrumbs, t])

  const resolver = useMemo(() => zodResolver(createProviderSchema(t)), [t])

  const form = useForm<ProviderFormData>({
    resolver,
    defaultValues: {
      name: '',
      provider_type: (selectedProvider ??
        'email') as ProviderFormData['provider_type'],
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

  useEffect(() => {
    if (selectedProvider && selectedProvider !== 'coming-soon') {
      form.setValue('provider_type', selectedProvider)
    }
  }, [selectedProvider, form])

  const previousLocaleRef = useRef(locale)
  useEffect(() => {
    if (previousLocaleRef.current === locale) return
    previousLocaleRef.current = locale
    if (Object.keys(form.formState.errors).length > 0) {
      void form.trigger()
    }
  }, [locale, form])

  const createEmailMutation = useMutation({
    ...createNotificationEmailProviderMutation(),
    meta: {
      errorTitle: t('addProvider.addEmailError'),
    },
    onSuccess: onProviderCreated(t('addProvider.addEmailSuccess')),
  })

  const createSlackMutation = useMutation({
    ...createSlackProviderMutation(),
    meta: {
      errorTitle: t('addProvider.addSlackError'),
    },
    onSuccess: onProviderCreated(t('addProvider.addSlackSuccess')),
  })

  const createWebhookMutation = useMutation({
    ...createWebhookProviderMutation(),
    meta: {
      errorTitle: t('addProvider.addWebhookError'),
    },
    onSuccess: onProviderCreated(t('addProvider.addWebhookSuccess')),
  })

  // Cloudflare uses the generic notification-provider endpoint (provider_type
  // + opaque config) rather than a dedicated typed mutation.
  const createCloudflareMutation = useMutation({
    ...createNotificationProviderMutation(),
    meta: {
      errorTitle: t('addProvider.addCloudflareError'),
    },
    onSuccess: onProviderCreated(t('addProvider.addCloudflareSuccess')),
  })

  // Telegram also uses the generic endpoint, which validates its config.
  const createTelegramMutation = useMutation({
    ...createNotificationProviderMutation(),
    meta: {
      errorTitle: t('addProvider.addTelegramError'),
    },
    onSuccess: onProviderCreated(t('addProvider.addTelegramSuccess')),
  })

  const testMutation = useMutation({
    ...testNotificationProviderMutation(),
    // A failed test answers with an error status and the provider's reason,
    // which the result callout below shows in place. Replacing the global
    // error toast avoids a second, generic "An error occurred".
    onError: () => {},
  })
  const sendTest = () => {
    if (!createdProvider) return
    testMutation.mutate({ path: { id: createdProvider.id } })
  }
  const leave = (fallback: string) =>
    returnTo ? navigate(returnTo, returnNavigation()) : navigate(fallback)

  const handleProviderSelect = (provider: ProviderType) => {
    if (provider === 'coming-soon') return
    form.setValue(
      'provider_type',
      provider as Exclude<ProviderType, 'coming-soon'>
    )
    createEmailMutation.reset()
    createSlackMutation.reset()
    createWebhookMutation.reset()
    createCloudflareMutation.reset()
    createTelegramMutation.reset()
    patch({ provider, step: 'configuration' })
  }

  const handleBack = () => {
    if (currentStep === 'configuration') {
      setCurrentStep('provider-type')
    }
  }

  const onSubmit = async (data: ProviderFormData) => {
    if (data.provider_type === 'slack') {
      await createSlackMutation.mutateAsync({
        body: {
          name: data.name,
          enabled: true,
          config: {
            webhook_url: data.config.webhook_url!,
            channel: data.config.channel ?? null,
          },
        },
      })
    } else if (data.provider_type === 'webhook') {
      await createWebhookMutation.mutateAsync({
        body: {
          name: data.name,
          config: {
            url: data.config.url!,
            method: data.config.method || 'POST',
            headers: (data.config.headers || {}) as Record<string, string>,
            timeout_secs: data.config.timeout_secs || 30,
          },
        },
      })
    } else if (data.provider_type === 'cloudflare') {
      await createCloudflareMutation.mutateAsync({
        body: {
          name: data.name,
          provider_type: 'cloudflare',
          enabled: true,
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
      await createTelegramMutation.mutateAsync({
        body: {
          name: data.name,
          provider_type: 'telegram',
          enabled: true,
          config: telegramConfigFromForm(data.config),
        },
      })
    } else {
      await createEmailMutation.mutateAsync({
        body: {
          name: data.name,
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
  }

  const isLoading =
    createEmailMutation.isPending ||
    createSlackMutation.isPending ||
    createWebhookMutation.isPending ||
    createCloudflareMutation.isPending ||
    createTelegramMutation.isPending

  const mutationError =
    createEmailMutation.error ??
    createSlackMutation.error ??
    createWebhookMutation.error ??
    createCloudflareMutation.error ??
    createTelegramMutation.error

  return (
    <Wizard
      fullWidth
      title={t('addProvider.pageTitle')}
      description={t('addProvider.description')}
      currentStep={currentStep}
      steps={[
        { id: 'provider-type', label: t('addProvider.stepChoose') },
        { id: 'configuration', label: t('addProvider.stepConfigure') },
        { id: 'complete', label: t('addProvider.stepReady') },
      ]}
      footer={
        currentStep === 'configuration' ? (
          <>
            <Button variant="ghost" disabled={isLoading} onClick={handleBack}>
              <ArrowLeft className="size-4" /> {t('common.back')}
            </Button>
            <Button
              type="submit"
              form="add-notification-provider-form"
              busy={isLoading}
              busyLabel={t('addProvider.addingBusy')}
            >
              {t('providerForm.createSubmit')}
            </Button>
          </>
        ) : currentStep === 'complete' ? (
          <>
            <Button
              variant="outline"
              busy={testMutation.isPending}
              busyLabel={t('addProvider.sendingTestBusy')}
              onClick={sendTest}
            >
              {t('addProvider.sendTest')}
            </Button>
            <Button onClick={() => leave('/settings/notifications?tab=routes')}>
              {returnTo
                ? t('notifications.returnToTask')
                : t('addProvider.viewRoutes')}
            </Button>
          </>
        ) : (
          <Button
            variant="outline"
            onClick={() => leave('/settings/notifications')}
          >
            {t('common.cancel')}
          </Button>
        )
      }
    >
      {currentStep === 'provider-type' && (
        <div className="space-y-5">
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-lg font-semibold outline-none"
          >
            {t('addProvider.chooseHeading')}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {providerOptions.map((provider) => (
              <Button
                key={provider.id}
                variant="outline"
                disabled={!provider.available}
                onClick={() => handleProviderSelect(provider.id)}
                className={cn(
                  'h-auto justify-start gap-3 whitespace-normal p-4 text-left',
                  selectedProvider === provider.id && 'border-primary'
                )}
              >
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-md border"
                >
                  {provider.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">
                    {t(provider.nameKey)}
                  </span>
                  <span className="mt-1 block text-sm font-normal text-muted-foreground">
                    {t(provider.descriptionKey)}
                  </span>
                  {!provider.available && (
                    <Badge variant="secondary" className="mt-2">
                      {t('addProvider.comingSoonBadge')}
                    </Badge>
                  )}
                </span>
                {provider.available && (
                  <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
                )}
              </Button>
            ))}
          </div>
        </div>
      )}
      {currentStep === 'configuration' && selectedProvider && (
        <div className="space-y-6">
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-lg font-semibold outline-none"
          >
            {t('addProvider.configureHeading', {
              provider: providerLabelKeys[selectedProvider]
                ? t(providerLabelKeys[selectedProvider]!)
                : selectedProvider,
            })}
          </h2>
          {mutationError && (
            <Callout tone="error" title={t('addProvider.addErrorTitle')}>
              {t('addProvider.addErrorBody')}{' '}
              {mutationError instanceof Error ? mutationError.message : ''}
            </Callout>
          )}
          <ProviderForm
            form={form}
            onSubmit={async (data) => {
              if (isLoading) return
              try {
                await onSubmit(data)
              } catch {
                /* Mutation state renders the retryable error above. */
              }
            }}
            isLoading={isLoading}
            isEdit={false}
            formId="add-notification-provider-form"
            hideSubmit
            hideProviderType
          />
        </div>
      )}
      {currentStep === 'complete' && (
        <div className="space-y-4">
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-lg font-semibold outline-none"
          >
            {t('addProvider.addedHeading')}
          </h2>
          <Status tone="ok" label={t('addProvider.readyStatus')} />
          <p className="text-sm text-muted-foreground">
            {t('addProvider.addedBody', {
              name: createdProvider?.name ?? t('addProvider.thisProvider'),
            })}
          </p>
          <ProviderTestResult
            isSuccess={testMutation.isSuccess}
            result={testMutation.data}
            error={testMutation.error}
          />
        </div>
      )}
    </Wizard>
  )
}

function ProviderTestResult({
  isSuccess,
  result,
  error,
}: {
  isSuccess: boolean
  result: { success: boolean; message?: string | null } | undefined
  error: unknown
}) {
  const { t } = useI18n()
  if (isSuccess && providerTestSucceeded(result)) {
    return <Status tone="ok" label={providerTestSuccessMessage(result, t)} />
  }
  if ((isSuccess && result && !result.success) || error) {
    return (
      <Callout
        tone="error"
        title={t('notifications.providers.testFailedToast')}
      >
        {providerTestFailureMessage(result, error, t)}
      </Callout>
    )
  }
  return null
}
