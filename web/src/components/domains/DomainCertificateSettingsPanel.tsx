// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { certificateSettingsErrors } from './certificate-settings'
import type { DomainCertificateSettings } from '@/api/client'
import {
  getCertificateSettingsOptions,
  updateCertificateSettingsMutation,
} from '@/api/client/@tanstack/react-query.gen'
import { ReadFailure } from '@/components/ui/read-failure'
import { useI18n } from '@/i18n'
import { Input } from '@temps-sdk/ui'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@temps-sdk/ui'
import { Field, Settings, SettingsGroup } from '@temps-sdk/ds'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'

export function DomainCertificateSettingsPanel({
  domainId,
  wildcard,
}: {
  domainId: number
  wildcard: boolean
}) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const options = getCertificateSettingsOptions({
    path: { domain_id: domainId },
  })
  const query = useQuery(options)
  const [draft, setDraft] = useState<DomainCertificateSettings | null>(null)
  const mutation = useMutation({
    ...updateCertificateSettingsMutation(),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: options.queryKey })
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(options.queryKey, saved)
      setDraft(null)
      toast.success(t('domainCertSettings.toast.saved'))
    },
  })
  const settings = draft ?? query.data
  if (!settings) {
    return query.isError ? (
      <ReadFailure
        resource={t('domainCertSettings.resource')}
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    ) : (
      <p role="status">{t('domainCertSettings.loading')}</p>
    )
  }
  const update = (change: Partial<DomainCertificateSettings>) => {
    if (!mutation.isPending) {
      mutation.reset()
      setDraft({ ...settings, ...change })
    }
  }
  const manual = query.data?.renewal_mode === 'manual'
  const rawErrors = certificateSettingsErrors(settings, wildcard)
  const validationMethodError =
    rawErrors['Validation method'] === 'Choose a validation method.'
      ? t('domainCertSettings.validation.chooseMethod')
      : rawErrors['Validation method'] ===
          'Wildcard certificates require DNS-01.'
        ? t('domainCertSettings.validation.wildcardRequiresDns01')
        : rawErrors['Validation method']
  const renewalWindowError = rawErrors['Renewal window']
    ? t('domainCertSettings.validation.renewalDaysRange')
    : undefined
  const alertWindowError = rawErrors['Alert window']
    ? t('domainCertSettings.validation.alertDaysRange')
    : undefined
  const errors: Record<string, string | undefined> = {
    [t('domainCertSettings.validation.fieldMethod')]: validationMethodError,
    [t('domainCertSettings.validation.fieldRenewalWindow')]: renewalWindowError,
    [t('domainCertSettings.validation.fieldAlertWindow')]: alertWindowError,
  }
  return (
    <Settings
      embedded
      title={t('domainCertSettings.title')}
      description={
        manual
          ? t('domainCertSettings.description.manual')
          : t('domainCertSettings.description.auto')
      }
      dirty={draft !== null}
      saving={mutation.isPending}
      errors={errors}
      saveLabel={t('domainCertSettings.saveLabel')}
      onSubmit={(event) => {
        event.preventDefault()
        if (!mutation.isPending && !Object.values(errors).some(Boolean))
          mutation.mutate({
            path: { domain_id: domainId },
            body: {
              challenge_type: settings.challenge_type,
              renewal_days: settings.renewal_days,
              alert_days: settings.alert_days,
              alerts_enabled: settings.alerts_enabled,
            },
          })
      }}
    >
      {query.isError && (
        <ReadFailure
          resource={t('domainCertSettings.resource')}
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      )}
      {mutation.isError && (
        <p role="alert" className="text-sm text-destructive">
          {t('domainCertSettings.saveErrorPrefix')}{' '}
          {typeof mutation.error === 'object' &&
          mutation.error &&
          'detail' in mutation.error
            ? String(mutation.error.detail)
            : t('domainCertSettings.tryAgain')}
        </p>
      )}
      <div className="max-w-5xl space-y-8">
        <SettingsGroup
          title={t('domainCertSettings.group.validationRenewal')}
          headingLevel="h3"
        >
          <Field
            className="max-w-md"
            label={t('domainCertSettings.field.validationMethodLabel')}
            description={
              wildcard
                ? t('domainCertSettings.field.validationMethodDescWildcard')
                : t('domainCertSettings.field.validationMethodDesc')
            }
            error={validationMethodError}
          >
            {(props) => (
              <Select
                value={settings.challenge_type}
                onValueChange={(challenge_type) => update({ challenge_type })}
              >
                <SelectTrigger {...props} className="max-w-md">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="http-01" disabled={wildcard}>
                    HTTP-01
                  </SelectItem>
                  <SelectItem value="dns-01">DNS-01</SelectItem>
                </SelectContent>
              </Select>
            )}
          </Field>
          {!manual && (
            <Field
              className="max-w-md"
              label={t('domainCertSettings.field.renewalDaysLabel')}
              description={t('domainCertSettings.field.renewalDaysDesc')}
              error={renewalWindowError}
            >
              {(props) => (
                <Input
                  {...props}
                  className="w-full"
                  type="number"
                  min={1}
                  max={90}
                  value={
                    Number.isFinite(settings.renewal_days)
                      ? settings.renewal_days
                      : ''
                  }
                  onChange={(event) =>
                    update({
                      renewal_days:
                        event.target.value === ''
                          ? NaN
                          : Number(event.target.value),
                    })
                  }
                />
              )}
            </Field>
          )}
          {settings.challenge_type === 'dns-01' && (
            <p className="text-sm text-muted-foreground">
              <Link
                className="text-foreground underline underline-offset-4"
                to="/dns-providers"
              >
                {t('domainCertSettings.dnsProviderLink')}
              </Link>{' '}
              {t('domainCertSettings.dnsProviderSuffix')}
            </p>
          )}
        </SettingsGroup>
        <SettingsGroup
          title={t('domainCertSettings.group.expiryAlerts')}
          headingLevel="h3"
        >
          <Field
            className="max-w-md"
            label={t('domainCertSettings.field.alertsEnabledLabel')}
            description={t('domainCertSettings.field.alertsEnabledDesc')}
          >
            {(props) => (
              <Select
                value={
                  settings.alerts_enabled == null
                    ? 'inherit'
                    : String(settings.alerts_enabled)
                }
                onValueChange={(value) =>
                  update({
                    alerts_enabled:
                      value === 'inherit' ? null : value === 'true',
                  })
                }
              >
                <SelectTrigger {...props} className="max-w-md">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="inherit">
                    {t('domainCertSettings.alertsOption.inherit')}
                  </SelectItem>
                  <SelectItem value="true">
                    {t('domainCertSettings.alertsOption.enabled')}
                  </SelectItem>
                  <SelectItem value="false">
                    {t('domainCertSettings.alertsOption.disabled')}
                  </SelectItem>
                </SelectContent>
              </Select>
            )}
          </Field>
          <Field
            className="max-w-md"
            label={t('domainCertSettings.field.alertDaysLabel')}
            optional
            description={
              manual
                ? t('domainCertSettings.field.alertDaysDescManual')
                : t('domainCertSettings.field.alertDaysDescAuto')
            }
            error={alertWindowError}
          >
            {(props) => (
              <Input
                {...props}
                className="w-full"
                type="number"
                min={1}
                max={90}
                value={settings.alert_days ?? ''}
                onChange={(event) =>
                  update({
                    alert_days:
                      event.target.value === ''
                        ? null
                        : Number(event.target.value),
                  })
                }
              />
            )}
          </Field>
          <Link className="text-sm underline" to="/monitoring/alerts">
            {t('domainCertSettings.manageAlertsLink')}
          </Link>
        </SettingsGroup>
      </div>
    </Settings>
  )
}
