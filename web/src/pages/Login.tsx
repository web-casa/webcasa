// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { AuthSplitLayout } from '@/components/auth/AuthSplitLayout'
import { LoginForm } from '@/components/auth/login-form'
import { AltchaWidget } from '@/components/auth/AltchaWidget'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { useI18n } from '@/i18n'
import {
  emailStatusOptions,
  loginMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type { ProblemDetails } from '@/api/client/types.gen'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertCircle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '@/contexts/AuthContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { problemDetail } from '@/lib/api-problem'
import { announceMutationFailure } from '@/lib/mutation-error-toast'
import { consumeReturnTo, goToReturnTo } from '@/lib/return-to'

/**
 * Maps opaque SSO error codes (from `login_error_code_for` in
 * `oidc_handler.rs`) to user-facing messages. Server returns codes
 * instead of raw IdP text so we don't leak IdP error descriptions
 * into the browser URL / history / Referer. Unknown codes fall
 * through to a generic message.
 */
const OIDC_ERROR_MESSAGES: Record<string, string> = {
  idp_error:
    'Your identity provider rejected the login. Check that your account is allowed.',
  idp_unreachable:
    "We couldn't reach your identity provider. Try again in a moment.",
  idp_rejected_code:
    'Your identity provider rejected the authorization code. Try signing in again.',
  state_invalid:
    'This SSO link is invalid or has already been used. Start sign-in again.',
  state_expired: 'This SSO link expired. Start sign-in again.',
  id_token_invalid:
    'Your identity provider returned an invalid token. Contact your administrator.',
  callback_invalid: 'The SSO callback was malformed. Start sign-in again.',
  email_missing:
    'Your identity provider did not return an email address. Grant the "email" scope and try again.',
  email_not_verified:
    'Your identity provider has not confirmed your email. Verify it at the IdP, then try again.',
  user_not_provisioned:
    'No Web.Casa account exists for this email. Ask an administrator to create one.',
  provider_disabled: 'This SSO provider is currently disabled.',
  credentials_changed:
    'Your password was reset by an administrator while you were signing in. Start sign-in again.',
  provider_not_found: 'The SSO provider configuration was not found.',
  no_provider_configured:
    'No SSO provider is configured on this Web.Casa instance.',
  issuer_invalid: 'The SSO provider URL is invalid.',
  return_to_invalid: 'Invalid post-login redirect target.',
  role_invalid: 'The role assigned by the SSO provider is invalid.',
  role_mapping_not_found: 'No matching SSO role mapping.',
  provider_conflict: 'SSO provider configuration conflict.',
  internal_error:
    'An internal error occurred while processing the SSO callback.',
}

function oidcErrorMessage(reason: string | null): string {
  if (!reason) return 'SSO sign-in failed.'
  return OIDC_ERROR_MESSAGES[reason] ?? 'SSO sign-in failed.'
}

export const Login = () => {
  const { t } = useI18n()
  usePageTitle(t('auth.loginCardTitle'))
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { refetch } = useAuth()
  const [searchParams] = useSearchParams()

  const { data: emailStatus } = useQuery(emailStatusOptions())
  const [captchaPayload, setCaptchaPayload] = useState<string | null>(null)
  const [captchaRequired, setCaptchaRequired] = useState(false)
  const [captchaReady, setCaptchaReady] = useState(true)
  const [captchaRefreshKey, setCaptchaRefreshKey] = useState(0)
  const [loginError, setLoginError] = useState<string | null>(null)

  const oidcError = useMemo(() => {
    if (searchParams.get('error') !== 'oidc_failed') {
      return null
    }
    // The server returns short opaque codes via `?reason=` (see
    // `login_error_code_for` in `oidc_handler.rs`) so we don't leak
    // raw IdP error text into the browser address bar / history /
    // Referer. Translate each known code into a user-facing message
    // here; unknown values fall through to a generic string.
    const reason = searchParams.get('reason')
    return oidcErrorMessage(reason)
  }, [searchParams])

  const login = useMutation({
    ...loginMutation(),
    meta: {
      errorTitle: t('auth.loginFailed'),
    },
    onError: (error, _variables, _onMutateResult, context) => {
      // A per-mutation onError replaces the app-wide default one, so surface
      // the failure both via toast and inline inside the login form.
      const problem = error as unknown as ProblemDetails
      setLoginError(problemDetail(error, t('auth.loginFailedFallback')))
      announceMutationFailure(problem, context)
      setCaptchaPayload(null)
      setCaptchaRefreshKey((k) => k + 1)
    },
    onSuccess: async (data) => {
      setLoginError(null)
      if (data.password_change_required) {
        navigate('/auth/change-password', { replace: true })
        return
      }

      if (data.mfa_required) {
        toast.info(t('auth.mfaVerifyPrompt'))
        navigate('/mfa-verify')
        return
      }

      if (data.mfa_enrollment_required && data.mfa_setup) {
        toast.info(t('auth.mfaSetupPrompt'))
        navigate('/auth/change-password', {
          replace: true,
          state: { mfaSetup: data.mfa_setup },
        })
        return
      }

      toast.success(t('auth.loggedInSuccess'))
      await queryClient.invalidateQueries({ queryKey: ['getCurrentUser'] })
      await refetch()
      goToReturnTo(navigate, consumeReturnTo('/dashboard'))
    },
  })

  // `mutate`, not `mutateAsync`: a rejected sign-in is reported by the
  // mutation's error handler (the "Login failed" toast) and must not also
  // escape this submit handler as an unhandled promise rejection.
  const handleSubmit = (data: { email: string; password: string }) => {
    if (captchaRequired && !captchaPayload) {
      return
    }
    setLoginError(null)
    login.mutate({
      body: {
        ...data,
        ...(captchaPayload ? { captcha_payload: captchaPayload } : {}),
      },
    })
  }

  return (
    <AuthSplitLayout>
      <div className="space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight">
            {t('auth.welcomeBack')}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t('auth.signInSubtitle')}
          </p>
        </div>

        {oidcError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>{t('auth.ssoFailed')}</AlertTitle>
            <AlertDescription>{oidcError}</AlertDescription>
          </Alert>
        )}

        <LoginForm
          variant="plain"
          onSubmit={handleSubmit}
          isLoading={login.isPending}
          oidcProviders={emailStatus?.oidc_providers ?? []}
          passwordResetAvailable={
            emailStatus?.password_reset_available ?? false
          }
          submitDisabled={captchaRequired && !captchaReady}
          errorMessage={loginError}
          onErrorDismiss={() => setLoginError(null)}
          captchaSlot={
            <AltchaWidget
              refreshKey={captchaRefreshKey}
              onPayloadChange={setCaptchaPayload}
              onStateChange={({ required, ready }) => {
                setCaptchaRequired(required)
                setCaptchaReady(ready)
              }}
            />
          }
        />
      </div>
    </AuthSplitLayout>
  )
}
