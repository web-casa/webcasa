// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, Cloud, Loader2, Lock } from 'lucide-react'
import type { ComponentType, ReactNode, SVGProps } from 'react'
import { useForm } from 'react-hook-form'
import { SiAuth0, SiGoogle, SiKeycloak, SiOkta } from 'react-icons/si'
import { Link } from 'react-router'
import { z } from 'zod'
import { signInEmailSchema } from '@/lib/sign-in-email'

const loginSchema = z.object({
  email: signInEmailSchema,
  password: z.string().min(1, 'Password is required'),
})

type LoginFormData = z.infer<typeof loginSchema>

export type OidcProviderOption = {
  /**
   * Stable opaque slug — used as the path parameter for
   * `/api/auth/oidc/login/{slug}`. The integer database ID is
   * intentionally omitted from the public providers endpoint to
   * prevent provider enumeration, so we route by slug here.
   */
  slug: string
  name: string
  /**
   * The provider template the admin selected when creating it (e.g.
   * `keycloak`, `okta`, `google`). Optional because OSS may serve older
   * clients that don't expose it. The login button renders a matching
   * brand logo when present, falling back to a generic Lock icon.
   */
  template?: string
}

/**
 * Pick a brand icon for an SSO provider. Brand marks come from
 * `react-icons/si` (simple-icons) where available — these are widely
 * recognised glyphs and match the provider's own visual identity, so
 * the user sees the logo they expect.
 *
 * Unknown / generic templates fall back to a lucide Lock icon. The
 * fallback is deliberately uniform-weight so the row layout stays
 * stable regardless of which provider mix is configured.
 */
function providerIcon(
  template?: string
): ComponentType<SVGProps<SVGSVGElement>> {
  switch (template) {
    case 'keycloak':
      return SiKeycloak
    case 'okta':
      return SiOkta
    case 'auth0':
      return SiAuth0
    case 'google':
      return SiGoogle
    case 'azure-ad':
      // No reliable single-color "Azure AD" simple-icons mark since the
      // Entra rebrand. Cloud is the right semantic fallback.
      return Cloud
    case 'generic':
    default:
      return Lock
  }
}

/**
 * Button copy for an OIDC provider.
 */
export function providerButtonLabel(
  provider: OidcProviderOption,
  t?: ReturnType<typeof useI18n>['t']
): string {
  return t
    ? t('auth.continueWith', { provider: provider.name })
    : `Sign in with ${provider.name}`
}

interface LoginFormProps {
  onSubmit: (data: LoginFormData) => void | Promise<void>
  isLoading?: boolean
  oidcProviders?: OidcProviderOption[]
  /**
   * Hide the email/password fields and the "or" divider. Used by EE when
   * the operator has disabled password login server-side — the form
   * collapses to an SSO-only chooser. When false (default), behaviour is
   * unchanged: email + password are shown, with SSO buttons above if
   * providers are configured.
   *
   * Submitting the form is also blocked when this is false-but-form-empty
   * (no fields rendered = nothing to submit), so we just skip rendering
   * the <form> entirely instead of relying on validation.
   */
  passwordLoginEnabled?: boolean
  /**
   * Show the "Forgot password?" link next to the password field. Only
   * true when the server has an email provider configured (reset links
   * are emailed), so we don't link users to a flow that can't deliver.
   */
  passwordResetAvailable?: boolean
  /** Optional security verification widget rendered above the Sign In button. */
  captchaSlot?: ReactNode
  /** Disable submit while a required security verification challenge is pending. */
  submitDisabled?: boolean
  /** Inline authentication error message displayed above the form fields. */
  errorMessage?: string | null
  /** Called when the user edits credentials so stale inline errors can be cleared. */
  onErrorDismiss?: () => void
  /**
   * Presentation variant: `card` (default) wraps the form in a bordered Card
   * with its own title/description header; `plain` renders the form directly
   * for split layouts that supply their own heading.
   */
  variant?: 'card' | 'plain'
}

export function LoginForm({
  onSubmit,
  isLoading,
  oidcProviders = [],
  passwordLoginEnabled = true,
  passwordResetAvailable = false,
  captchaSlot,
  submitDisabled = false,
  errorMessage = null,
  onErrorDismiss,
  variant = 'card',
}: LoginFormProps) {
  const { t } = useI18n()
  const form = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  })

  const handleSubmit = async (data: LoginFormData) => {
    await onSubmit(data)
  }

  const startOidcLogin = (slug: string) => {
    window.location.assign(`/api/auth/oidc/login/${encodeURIComponent(slug)}`)
  }

  const visibleOidcProviders = oidcProviders.filter(
    (provider) => provider.template !== 'temps_cloud'
  )

  const formBody = (
    <>
      {visibleOidcProviders.length > 0 && (
        <div className="mb-4 space-y-3">
          {visibleOidcProviders.map((provider) => {
            const Icon = providerIcon(provider.template)
            return (
              <Button
                key={provider.slug}
                type="button"
                variant="outline"
                className="w-full"
                disabled={isLoading}
                onClick={() => startOidcLogin(provider.slug)}
              >
                {/* `aria-hidden` because the visible button text
                    already announces the provider — pairing the icon
                    with the same label would make screen readers
                    say "Keycloak Sign in with Keycloak". */}
                <Icon className="mr-2 h-4 w-4" aria-hidden="true" />
                {providerButtonLabel(provider, t)}
              </Button>
            )
          })}
          {passwordLoginEnabled && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <div className="h-px flex-1 bg-border" />
              {t('auth.orContinueWith')}
              <div className="h-px flex-1 bg-border" />
            </div>
          )}
        </div>
      )}

      {!passwordLoginEnabled && visibleOidcProviders.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {t('auth.passwordLoginDisabled')}
        </p>
      )}

      {passwordLoginEnabled && (
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-4"
          >
            {errorMessage && (
              <Alert variant="destructive" role="alert">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            )}
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('auth.email')}</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      placeholder={t('auth.emailPlaceholder')}
                      disabled={isLoading}
                      {...field}
                      onChange={(e) => {
                        onErrorDismiss?.()
                        field.onChange(e)
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-center justify-between">
                    <FormLabel>{t('auth.password')}</FormLabel>
                    {passwordResetAvailable && (
                      <Link
                        to="/forgot-password"
                        className="text-sm font-medium text-muted-foreground hover:text-foreground"
                      >
                        {t('auth.forgotPassword')}
                      </Link>
                    )}
                  </div>
                  <FormControl>
                    <Input
                      type="password"
                      placeholder={t('auth.passwordPlaceholder')}
                      disabled={isLoading}
                      {...field}
                      onChange={(e) => {
                        onErrorDismiss?.()
                        field.onChange(e)
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {captchaSlot}
            <Button
              type="submit"
              className="w-full"
              disabled={isLoading || submitDisabled}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t('auth.signingIn')}
                </>
              ) : (
                t('auth.signIn')
              )}
            </Button>
          </form>
        </Form>
      )}
    </>
  )

  if (variant === 'plain') {
    return <div className="w-full">{formBody}</div>
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="text-2xl">{t('auth.loginCardTitle')}</CardTitle>
        <CardDescription>{t('auth.loginCardDescription')}</CardDescription>
      </CardHeader>
      <CardContent>{formBody}</CardContent>
    </Card>
  )
}
