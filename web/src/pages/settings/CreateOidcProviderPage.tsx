// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  createOidcProviderMutation,
  listOidcProvidersQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import {
  OidcProviderForm,
  type OidcProviderFormValues,
} from '@/components/settings/OidcProviderForm'
import {
  createDefaultOidcProviderForm,
  getOidcRedirectUri,
  OIDC_REQUIRED_FIELDS,
  oidcFieldErrorMessage,
  oidcFormFieldErrors,
  type OidcFieldErrors,
  type OidcRequiredField,
  problemMessage,
} from '@/components/settings/oidc-provider-constants'
import { PageHeader } from '@/components/layout/PageContainer'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n } from '@/i18n'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'

function createFormToRequest(form: OidcProviderFormValues) {
  return {
    name: form.name.trim(),
    issuer_url: form.issuer_url.trim(),
    client_id: form.client_id.trim(),
    client_secret: form.client_secret,
    scopes: form.scopes.trim(),
    enabled: form.enabled,
    jit_provisioning: form.jit_provisioning,
    template: form.template,
    group_claim: form.group_claim.trim(),
    role_claim: form.role_claim.trim(),
    default_role: form.default_role,
    trust_idp_email: form.trust_idp_email,
  }
}

export function CreateOidcProviderPage() {
  const { t } = useI18n()
  usePageTitle(t('settingsOidc.create.pageTitle'))
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { setBreadcrumbs } = useBreadcrumbs()
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  const [form, setForm] = useState<OidcProviderFormValues>(() => {
    const defaults = createDefaultOidcProviderForm()
    return {
      name: defaults.name,
      template: defaults.template ?? 'generic',
      enabled: defaults.enabled ?? false,
      issuer_url: defaults.issuer_url,
      client_id: defaults.client_id,
      client_secret: defaults.client_secret,
      scopes: defaults.scopes ?? 'openid profile email',
      default_role: defaults.default_role ?? 'user',
      role_claim: defaults.role_claim ?? 'roles',
      group_claim: defaults.group_claim ?? 'groups',
      jit_provisioning: defaults.jit_provisioning ?? true,
      trust_idp_email: defaults.trust_idp_email ?? false,
    }
  })

  // Store only invalid field keys in state; derive localized messages on render
  // so language switches re-translate visible errors immediately.
  const [invalidFields, setInvalidFields] = useState<
    Partial<Record<OidcRequiredField, true>>
  >({})

  const fieldErrors = useMemo<OidcFieldErrors>(() => {
    const errors: OidcFieldErrors = {}
    for (const { field } of OIDC_REQUIRED_FIELDS) {
      if (invalidFields[field]) {
        errors[field] = oidcFieldErrorMessage(field, t)
      }
    }
    return errors
  }, [invalidFields, t])

  // Editing a field withdraws only that field's message.
  const handleFormChange = (next: OidcProviderFormValues) => {
    setInvalidFields((current) => {
      const remaining = { ...current }
      for (const { field } of OIDC_REQUIRED_FIELDS) {
        if (next[field] !== form[field]) delete remaining[field]
      }
      return remaining
    })
    setForm(next)
  }

  const redirectUri = useMemo(() => getOidcRedirectUri(), [])

  const createProvider = useMutation({
    ...createOidcProviderMutation(),
    onSuccess: async () => {
      toast.success(t('settingsOidc.create.savedToast'))
      await queryClient.invalidateQueries({
        queryKey: listOidcProvidersQueryKey(),
      })
      navigate('/settings/auth')
    },
    onError: (error, variables) => {
      if (
        handleSensitiveActionError(error, () =>
          createProvider.mutate(variables)
        )
      ) {
        return
      }
      toast.error(
        problemMessage(error, t('settingsOidc.create.saveFailedToast'))
      )
    },
  })

  useEffect(() => {
    setBreadcrumbs([
      { label: t('nav.settings'), href: '/settings' },
      { label: t('settingsAuth.pageTitle'), href: '/settings/auth' },
      { label: t('settingsOidc.create.pageTitle') },
    ])
  }, [setBreadcrumbs, t])

  const handleSubmit = () => {
    const errors = oidcFormFieldErrors(createFormToRequest(form), t)
    const nextInvalid: Partial<Record<OidcRequiredField, true>> = {}
    for (const { field } of OIDC_REQUIRED_FIELDS) {
      if (errors[field]) nextInvalid[field] = true
    }
    setInvalidFields(nextInvalid)
    const firstInvalid = OIDC_REQUIRED_FIELDS.find(({ field }) => errors[field])
    if (firstInvalid) {
      document.getElementById(firstInvalid.inputId)?.focus()
      return
    }
    createProvider.mutate({ body: createFormToRequest(form) })
  }

  return (
    <div className="w-full space-y-6 py-2">
      {verificationDialog}
      <div className="flex items-start gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate('/settings/auth')}
          aria-label={t('settingsOidc.create.backAria')}
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <PageHeader
          className="min-w-0 flex-1"
          title={t('settingsOidc.create.pageTitle')}
          description={t('settingsOidc.create.description')}
        />
      </div>

      <Card>
        <CardHeader className="border-b">
          <CardTitle>{t('settingsOidc.create.cardTitle')}</CardTitle>
          <CardDescription>
            {t('settingsOidc.create.cardDescription')}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <OidcProviderForm
            mode="create"
            value={form}
            onChange={handleFormChange}
            errors={fieldErrors}
            redirectUri={redirectUri}
            onCancel={() => navigate('/settings/auth')}
            onSubmit={handleSubmit}
            submitting={createProvider.isPending}
            submitLabel={t('common.save')}
          />
        </CardContent>
      </Card>
    </div>
  )
}
