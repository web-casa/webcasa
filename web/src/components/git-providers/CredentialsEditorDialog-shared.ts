// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type {
  ProviderResponse,
  UpdateProviderCredentialsRequest,
} from '@/api/client/types.gen'
import { translate, type TranslateFn } from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

/** The credential fields the editor can send (the generated request body). */
export type UpdateProviderCredentialsBody = UpdateProviderCredentialsRequest

export interface FieldSpec {
  key: keyof UpdateProviderCredentialsBody
  label: string
  type: 'text' | 'password' | 'textarea'
  placeholder: string
  help?: string
  /** A field that must be replaced together with this one. */
  pairedWith?: keyof UpdateProviderCredentialsBody
}

export function fieldsForProvider(
  provider: ProviderResponse,
  t: TranslateFn = defaultT
): FieldSpec[] {
  const type = provider.provider_type
  const method = provider.auth_method
  const keepCurrentPlaceholder = t(
    'gitCredentialsEditor.placeholder.keepCurrent'
  )

  if (type === 'github' && (method === 'app' || method === 'github_app')) {
    return [
      {
        key: 'app_id',
        label: t('gitCredentialsEditor.field.appId'),
        type: 'text',
        placeholder: '123456',
        help: t('gitCredentialsEditor.help.githubAppId'),
      },
      {
        key: 'client_id',
        label: t('gitCredentialsEditor.field.clientId'),
        type: 'text',
        placeholder: 'Iv1.abc…',
      },
      {
        key: 'client_secret',
        label: t('gitCredentialsEditor.field.clientSecret'),
        type: 'password',
        placeholder: keepCurrentPlaceholder,
      },
      {
        key: 'private_key',
        label: t('gitCredentialsEditor.field.privateKeyPem'),
        type: 'textarea',
        placeholder: keepCurrentPlaceholder,
        help: t('gitCredentialsEditor.help.privateKeyPem'),
      },
      {
        key: 'webhook_secret',
        label: t('gitCredentialsEditor.field.webhookSecret'),
        type: 'password',
        placeholder: keepCurrentPlaceholder,
      },
    ]
  }

  if (type === 'gitlab' && method === 'oauth') {
    return [
      {
        key: 'client_id',
        label: t('gitCredentialsEditor.field.gitlabApplicationIdClientId'),
        type: 'text',
        placeholder: t('gitCredentialsEditor.placeholder.gitlabAppDetails'),
      },
      {
        key: 'client_secret',
        label: t('gitCredentialsEditor.field.gitlabClientSecret'),
        type: 'password',
        placeholder: keepCurrentPlaceholder,
      },
    ]
  }

  if (type === 'gitlab' && method === 'gitlab_app') {
    return [
      {
        key: 'app_id',
        label: t('gitCredentialsEditor.field.applicationId'),
        type: 'text',
        placeholder: t(
          'gitCredentialsEditor.placeholder.gitlabAppDetailsShort'
        ),
      },
      {
        key: 'app_secret',
        label: t('gitCredentialsEditor.field.secret'),
        type: 'password',
        placeholder: keepCurrentPlaceholder,
      },
    ]
  }

  if (method === 'pat' || method === 'token') {
    return [
      {
        key: 'token',
        label: t('gitCredentialsEditor.field.personalAccessToken'),
        type: 'password',
        placeholder: keepCurrentPlaceholder,
        help:
          type === 'github'
            ? t('gitCredentialsEditor.help.githubPat')
            : t('gitCredentialsEditor.help.gitlabPat'),
      },
    ]
  }

  if (method === 'basic') {
    return [
      {
        key: 'username',
        label: t('gitCredentialsEditor.field.username'),
        type: 'text',
        placeholder: keepCurrentPlaceholder,
      },
      {
        key: 'password',
        label:
          type === 'bitbucket'
            ? t('gitCredentialsEditor.field.appPassword')
            : t('gitCredentialsEditor.field.passwordOrToken'),
        type: 'password',
        placeholder: keepCurrentPlaceholder,
      },
    ]
  }

  if (method === 'ssh') {
    return [
      {
        key: 'private_key',
        label: t('gitCredentialsEditor.field.privateKey'),
        type: 'textarea',
        placeholder: keepCurrentPlaceholder,
        help: t('gitCredentialsEditor.help.sshPrivateKey'),
        pairedWith: 'public_key',
      },
      {
        key: 'public_key',
        label: t('gitCredentialsEditor.field.publicKey'),
        type: 'textarea',
        placeholder: 'ssh-ed25519 AAAA… deploy@example',
        pairedWith: 'private_key',
      },
    ]
  }

  return []
}

/**
 * Errors to show beside fields before Save: a paired field (an SSH key pair)
 * left blank while its partner is filled in, which the server would refuse.
 * Keyed by field; empty when the values can be submitted.
 */
export function credentialFieldErrors(
  fields: FieldSpec[],
  values: Record<string, string | undefined>,
  t: TranslateFn = defaultT
): Partial<Record<keyof UpdateProviderCredentialsBody, string>> {
  const filled = (key: string) => (values[key] ?? '').trim().length > 0
  const errors: Partial<Record<keyof UpdateProviderCredentialsBody, string>> =
    {}
  for (const field of fields) {
    const partner = fields.find((other) => other.key === field.pairedWith)
    if (partner && !filled(field.key) && filled(partner.key)) {
      errors[field.key] = t('gitCredentialsEditor.error.pairedRequired', {
        partner: partner.label.toLowerCase(),
        field: field.label.toLowerCase(),
      })
    }
  }
  return errors
}

/** True when the provider's auth method has editable fields. Use to gate
 *  whether to show the "Edit Credentials" action in the UI. */
// Pure capability helper intentionally shared with the provider detail page.
export function providerHasEditableCredentials(
  provider: ProviderResponse
): boolean {
  return fieldsForProvider(provider).length > 0
}

export interface Props {
  provider: ProviderResponse
  open: boolean
  onOpenChange: (open: boolean) => void
}
