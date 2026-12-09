'use client'

// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0
import { HighlightedCode } from '@/components/ui/code-block'

import { Button } from '@/components/ui/button'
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
import { NumberInput } from '@/components/ui/number-input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { createCredentialRevealGuard } from '@/lib/credential-reveal-state'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { InputHTMLAttributes, useEffect, useRef, useState } from 'react'
import { UseFormReturn } from 'react-hook-form'
import { toast } from 'sonner'
import { reportSubmitFailure } from '@/lib/unhandled-rejections'
import { useI18n } from '@/i18n'
import { ProviderFormData } from './schemas'

interface ProviderFormProps {
  form: UseFormReturn<ProviderFormData>
  onSubmit: (data: ProviderFormData) => Promise<void>
  isEdit?: boolean
  isLoading?: boolean
  formId?: string
  hideSubmit?: boolean
  /** The surrounding wizard already owns provider selection. */
  hideProviderType?: boolean
  revealScopeKey?: string | number
  onRevealCredential?: (field: string) => Promise<string>
}

const MASKED_VALUE = '***'

interface RevealableInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'onChange' | 'value'
> {
  fieldPath: string
  value: string | undefined
  onChange: (value: string) => void
  onRevealCredential?: (field: string) => Promise<string>
}

function RevealableInput({
  fieldPath,
  value,
  onChange,
  onRevealCredential,
  type = 'text',
  ...inputProps
}: RevealableInputProps) {
  const { t } = useI18n()
  const [isRevealed, setIsRevealed] = useState(false)
  const [isRevealing, setIsRevealing] = useState(false)
  const revealGuard = useRef(createCredentialRevealGuard())

  useEffect(() => {
    const guard = createCredentialRevealGuard()
    revealGuard.current = guard
    return () => guard.invalidate()
  }, [])

  const canReveal =
    !!onRevealCredential && (value === MASKED_VALUE || isRevealed)

  const toggleReveal = async () => {
    if (isRevealed) {
      revealGuard.current.cancel(fieldPath)
      onChange(MASKED_VALUE)
      setIsRevealed(false)
      return
    }

    if (!onRevealCredential) return

    setIsRevealing(true)
    const request = revealGuard.current.begin(fieldPath)
    try {
      const revealedValue = await onRevealCredential(fieldPath)
      if (!revealGuard.current.isCurrent(fieldPath, request)) return
      onChange(revealedValue)
      setIsRevealed(true)
    } catch {
      if (revealGuard.current.isCurrent(fieldPath, request)) {
        toast.error(t('providerForm.revealError'))
      }
    } finally {
      if (revealGuard.current.finish(fieldPath, request)) {
        setIsRevealing(false)
      }
    }
  }

  return (
    <div className="flex items-center gap-2">
      <Input
        {...inputProps}
        type={type === 'password' && isRevealed ? 'text' : type}
        value={value ?? ''}
        onChange={(event) => {
          // What the user types wins over a reveal still in flight: its
          // response must not overwrite the replacement they are entering.
          revealGuard.current.cancel(fieldPath)
          setIsRevealing(false)
          onChange(event.target.value)
        }}
      />
      {canReveal && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={toggleReveal}
          disabled={isRevealing || inputProps.disabled}
          aria-label={
            isRevealed
              ? t('providerForm.hideValue')
              : t('providerForm.revealValue')
          }
          title={
            isRevealed
              ? t('providerForm.hideValue')
              : t('providerForm.revealValue')
          }
        >
          {isRevealing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : isRevealed ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
        </Button>
      )}
    </div>
  )
}

export function ProviderForm({
  form,
  onSubmit,
  isEdit = false,
  isLoading = false,
  formId,
  hideSubmit = false,
  hideProviderType = false,
  revealScopeKey,
  onRevealCredential,
}: ProviderFormProps) {
  const { t } = useI18n()
  const providerType = form.watch('provider_type')
  const tlsMode = form.watch('config.tls_mode')

  const showToastFormError = (error: unknown) => {
    toast.error(
      t('providerForm.formErrorsToast', { details: JSON.stringify(error) })
    )
  }

  // The page's mutation reports a failed save with the server's reason; a
  // rejection left to react-hook-form would escape as an unhandled one.
  const submitProvider = async (data: ProviderFormData) => {
    try {
      await onSubmit(data)
    } catch (error) {
      reportSubmitFailure(error)
    }
  }

  // Suggest port based on TLS mode
  const getSuggestedPort = () => {
    switch (tlsMode) {
      case 'None':
        return '25'
      case 'Tls':
        return '465'
      case 'Starttls':
      default:
        return '587'
    }
  }

  return (
    <Form {...form}>
      <form
        id={formId}
        onSubmit={form.handleSubmit(submitProvider, showToastFormError)}
        className="space-y-4 py-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('providerForm.nameLabel')}</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    placeholder={t('providerForm.namePlaceholder')}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {!isEdit && !hideProviderType && (
            <FormField
              control={form.control}
              name="provider_type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('providerForm.typeLabel')}</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="email">
                        {t('providerForm.typeEmail')}
                      </SelectItem>
                      <SelectItem value="slack">
                        {t('providerForm.typeSlack')}
                      </SelectItem>
                      <SelectItem value="webhook">
                        {t('providerForm.typeWebhook')}
                      </SelectItem>
                      <SelectItem value="cloudflare">
                        {t('providerForm.typeCloudflare')}
                      </SelectItem>
                      <SelectItem value="telegram">
                        {t('providerForm.typeTelegram')}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
        </div>

        {providerType === 'email' && (
          <div className="space-y-6">
            {/* Server Configuration Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium leading-none">
                {t('providerForm.email.sectionTitle')}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="config.smtp_host"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('providerForm.email.smtpHostLabel')}
                      </FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="smtp.example.com" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="config.smtp_port"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('providerForm.email.smtpPortLabel')}
                      </FormLabel>
                      <FormControl>
                        <NumberInput
                          name={field.name}
                          ref={field.ref}
                          onBlur={field.onBlur}
                          placeholder={getSuggestedPort()}
                          inputMode="numeric"
                          onValueChange={(value) =>
                            field.onChange(value ?? Number.NaN)
                          }
                          value={field.value}
                        />
                      </FormControl>
                      <FormDescription>
                        {t('providerForm.email.smtpPortHelp')}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <FormField
              control={form.control}
              name="config.tls_mode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('providerForm.email.tlsModeLabel')}</FormLabel>
                  <Select
                    onValueChange={(value) =>
                      field.onChange(value || undefined)
                    }
                    value={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue
                          placeholder={t(
                            'providerForm.email.tlsModePlaceholder'
                          )}
                        />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="None">
                        {t('providerForm.email.tlsNone')}
                      </SelectItem>
                      <SelectItem value="Starttls">
                        {t('providerForm.email.tlsStarttls')}
                      </SelectItem>
                      <SelectItem value="Tls">
                        {t('providerForm.email.tlsDirect')}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    {t('providerForm.email.tlsModeHelp')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="config.starttls_required"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">
                      {t('providerForm.email.requireStarttlsLabel')}
                    </FormLabel>
                    <FormDescription>
                      {t('providerForm.email.requireStarttlsHelp')}
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value ?? false}
                      onCheckedChange={field.onChange}
                      disabled={form.watch('config.tls_mode') !== 'Starttls'}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="config.accept_invalid_certs"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">
                      {t('providerForm.email.acceptInvalidCertsLabel')}
                    </FormLabel>
                    <FormDescription>
                      {t('providerForm.email.acceptInvalidCertsHelp')}
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value ?? false}
                      onCheckedChange={field.onChange}
                      disabled={form.watch('config.tls_mode') === 'None'}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="config.use_credentials"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4 md:col-span-2">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">
                      {t('providerForm.email.useAuthLabel')}
                    </FormLabel>
                    <FormDescription>
                      {t('providerForm.email.useAuthHelp')}
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value ?? false}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="config.smtp_username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('providerForm.email.smtpUsernameLabel')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder={t(
                        'providerForm.email.smtpUsernamePlaceholder'
                      )}
                      disabled={!form.watch('config.use_credentials')}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="config.password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('providerForm.email.smtpPasswordLabel')}
                  </FormLabel>
                  <FormControl>
                    <RevealableInput
                      key={`${revealScopeKey}:password`}
                      fieldPath="password"
                      value={field.value}
                      onChange={field.onChange}
                      onRevealCredential={onRevealCredential}
                      type="password"
                      placeholder="••••••••"
                      disabled={!form.watch('config.use_credentials')}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="config.from_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('providerForm.email.fromNameLabel')}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder={t('providerForm.email.fromNamePlaceholder')}
                    />
                  </FormControl>
                  <FormDescription>
                    {t('providerForm.email.fromNameHelp')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="config.from_address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('providerForm.email.fromAddressLabel')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="email"
                      placeholder="notifications@example.com"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="config.to_addresses"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('providerForm.email.toAddressesLabel')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="recipient1@example.com, recipient2@example.com"
                      onChange={(e) =>
                        field.onChange(
                          e.target.value.split(',').map((email) => email.trim())
                        )
                      }
                      value={field.value?.join(', ') || ''}
                    />
                  </FormControl>
                  <FormDescription>
                    {t('providerForm.email.toAddressesHelp')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        )}

        {providerType === 'slack' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <FormField
                control={form.control}
                name="config.webhook_url"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('providerForm.slack.webhookUrlLabel')}
                    </FormLabel>
                    <FormControl>
                      <RevealableInput
                        key={`${revealScopeKey}:webhook_url`}
                        fieldPath="webhook_url"
                        value={field.value}
                        onChange={field.onChange}
                        onRevealCredential={onRevealCredential}
                        placeholder="https://hooks.slack.com/..."
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="config.channel"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('providerForm.slack.channelLabel')}</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="#notifications" />
                  </FormControl>
                  <FormDescription>
                    {t('providerForm.slack.channelHelp')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        )}

        {providerType === 'webhook' && (
          <div className="space-y-6">
            <div className="space-y-4">
              <h3 className="text-sm font-medium leading-none">
                {t('providerForm.webhook.sectionTitle')}
              </h3>
              <p className="text-sm text-muted-foreground">
                {t('providerForm.webhook.sectionDescription')}
              </p>
            </div>

            <FormField
              control={form.control}
              name="config.url"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('providerForm.webhook.urlLabel')}</FormLabel>
                  <FormControl>
                    <RevealableInput
                      key={`${revealScopeKey}:url`}
                      fieldPath="url"
                      value={field.value}
                      onChange={field.onChange}
                      onRevealCredential={onRevealCredential}
                      placeholder="https://api.example.com/webhook"
                    />
                  </FormControl>
                  <FormDescription>
                    {t('providerForm.webhook.urlHelp')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="config.method"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('providerForm.webhook.methodLabel')}
                    </FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value || 'POST'}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue
                            placeholder={t(
                              'providerForm.webhook.methodPlaceholder'
                            )}
                          />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="POST">POST</SelectItem>
                        <SelectItem value="PUT">PUT</SelectItem>
                        <SelectItem value="PATCH">PATCH</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="config.timeout_secs"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('providerForm.webhook.timeoutLabel')}
                    </FormLabel>
                    <FormControl>
                      <NumberInput
                        name={field.name}
                        ref={field.ref}
                        onBlur={field.onBlur}
                        placeholder="30"
                        min={1}
                        max={300}
                        onValueChange={(value) =>
                          field.onChange(value ?? Number.NaN)
                        }
                        value={field.value}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="space-y-4">
              <h4 className="text-sm font-medium leading-none">
                {t('providerForm.webhook.headersTitle')}
              </h4>
              <p className="text-sm text-muted-foreground">
                {t('providerForm.webhook.headersDescription')}
              </p>

              <FormField
                control={form.control}
                name="config.headers"
                render={({ field }) => {
                  const headers = field.value || {}
                  const headerEntries = Object.entries(headers)

                  const addHeader = () => {
                    field.onChange({ ...headers, '': '' })
                  }

                  const updateHeader = (
                    oldKey: string,
                    newKey: string,
                    value: string
                  ) => {
                    const newHeaders = { ...headers }
                    if (oldKey !== newKey) {
                      delete newHeaders[oldKey]
                    }
                    if (newKey) {
                      newHeaders[newKey] = value
                    }
                    field.onChange(newHeaders)
                  }

                  const removeHeader = (key: string) => {
                    const newHeaders = { ...headers }
                    delete newHeaders[key]
                    field.onChange(newHeaders)
                  }

                  return (
                    <FormItem>
                      <div className="space-y-2">
                        {headerEntries.map(([key, value], index) => (
                          <div key={index} className="flex gap-2 items-center">
                            <Input
                              placeholder={t(
                                'providerForm.webhook.headerNamePlaceholder'
                              )}
                              value={key}
                              onChange={(e) =>
                                updateHeader(
                                  key,
                                  e.target.value,
                                  value as string
                                )
                              }
                              className="flex-1"
                            />
                            <RevealableInput
                              key={`${revealScopeKey}:${key}:${index}`}
                              fieldPath={`headers.${key}`}
                              placeholder={t(
                                'providerForm.webhook.headerValuePlaceholder'
                              )}
                              value={value as string}
                              onChange={(newValue) =>
                                updateHeader(key, key, newValue)
                              }
                              onRevealCredential={onRevealCredential}
                              className="flex-1"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => removeHeader(key)}
                            >
                              {t('providerForm.webhook.removeHeader')}
                            </Button>
                          </div>
                        ))}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={addHeader}
                        >
                          {t('providerForm.webhook.addHeader')}
                        </Button>
                      </div>
                      <FormDescription>
                        {t('providerForm.webhook.headersHelp')}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )
                }}
              />
            </div>

            <div className="rounded-lg border p-4 bg-muted/50">
              <h4 className="text-sm font-medium mb-2">
                {t('providerForm.webhook.payloadTitle')}
              </h4>
              <pre
                tabIndex={0}
                className="text-xs text-muted-foreground overflow-x-auto"
              >
                <HighlightedCode
                  code={`{
  "id": "notification-uuid",
  "title": "Alert Title",
  "message": "Alert message content",
  "type": "error | warning | info | alert",
  "priority": "critical | high | normal | low",
  "severity": "critical | warning | info",
  "timestamp": "2025-01-01T12:00:00Z",
  "metadata": { "key": "value" }
}`}
                  language="json"
                />
              </pre>
            </div>
          </div>
        )}

        {providerType === 'cloudflare' && (
          <div className="space-y-6">
            <div className="space-y-4">
              <h3 className="text-sm font-medium leading-none">
                {t('providerForm.cloudflare.sectionTitle')}
              </h3>
              <p className="text-sm text-muted-foreground">
                {t('providerForm.cloudflare.sectionDescription')}
              </p>
            </div>

            <FormField
              control={form.control}
              name="config.account_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('providerForm.cloudflare.accountIdLabel')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="023e105f4ecef8ad9ca31a8372d0c353"
                    />
                  </FormControl>
                  <FormDescription>
                    {t('providerForm.cloudflare.accountIdHelp')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="config.api_token"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('providerForm.cloudflare.apiTokenLabel')}
                  </FormLabel>
                  <FormControl>
                    <RevealableInput
                      key={`${revealScopeKey}:api_token`}
                      fieldPath="api_token"
                      value={field.value}
                      onChange={field.onChange}
                      onRevealCredential={onRevealCredential}
                      type="password"
                      placeholder="••••••••"
                      autoComplete="off"
                    />
                  </FormControl>
                  <FormDescription>
                    {t('providerForm.cloudflare.apiTokenHelp')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="config.from_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('providerForm.email.fromNameLabel')}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder={t('providerForm.email.fromNamePlaceholder')}
                    />
                  </FormControl>
                  <FormDescription>
                    {t('providerForm.email.fromNameHelp')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="config.from_address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('providerForm.email.fromAddressLabel')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="email"
                      placeholder="welcome@infracf.example.com"
                    />
                  </FormControl>
                  <FormDescription>
                    {t('providerForm.cloudflare.fromAddressHelp')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="config.to_addresses"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('providerForm.email.toAddressesLabel')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="recipient1@example.com, recipient2@example.com"
                      onChange={(e) =>
                        field.onChange(
                          e.target.value.split(',').map((email) => email.trim())
                        )
                      }
                      value={field.value?.join(', ') || ''}
                    />
                  </FormControl>
                  <FormDescription>
                    {t('providerForm.email.toAddressesHelp')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        )}

        {providerType === 'telegram' && (
          <div className="space-y-6">
            <div className="space-y-2">
              <h3 className="text-sm font-medium leading-none">
                {t('providerForm.telegram.sectionTitle')}
              </h3>
              <p className="text-sm text-muted-foreground">
                {t('providerForm.telegram.descriptionPrefix')}
                <a
                  href="https://t.me/BotFather"
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                >
                  @BotFather
                </a>
                {t('providerForm.telegram.descriptionSuffix')}
              </p>
            </div>

            <FormField
              control={form.control}
              name="config.bot_token"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('providerForm.telegram.botTokenLabel')}
                  </FormLabel>
                  <FormControl>
                    <RevealableInput
                      key={`${revealScopeKey}:bot_token`}
                      fieldPath="bot_token"
                      value={field.value}
                      onChange={field.onChange}
                      onRevealCredential={onRevealCredential}
                      type="password"
                      placeholder="123456789:AA…"
                      autoComplete="off"
                    />
                  </FormControl>
                  <FormDescription>
                    {t('providerForm.telegram.botTokenHelp')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="config.chat_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('providerForm.telegram.chatIdLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        value={field.value ?? ''}
                        placeholder="-1001234567890"
                        autoComplete="off"
                      />
                    </FormControl>
                    <FormDescription>
                      {t('providerForm.telegram.chatIdHelp')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="config.message_thread_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('providerForm.telegram.topicIdLabel')}
                    </FormLabel>
                    <FormControl>
                      <NumberInput
                        name={field.name}
                        ref={field.ref}
                        onBlur={field.onBlur}
                        placeholder="42"
                        inputMode="numeric"
                        onValueChange={(value) =>
                          field.onChange(value ?? Number.NaN)
                        }
                        value={field.value}
                      />
                    </FormControl>
                    <FormDescription>
                      {t('providerForm.telegram.topicIdHelp')}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>
        )}

        {!hideSubmit && (
          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={isLoading}>
              {isLoading
                ? t('providerForm.saving')
                : isEdit
                  ? t('providerForm.updateSubmit')
                  : t('providerForm.createSubmit')}
            </Button>
          </div>
        )}
      </form>
    </Form>
  )
}
