// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { AuthSplitLayout } from '@/components/auth/AuthSplitLayout'
import { useState } from 'react'
import { AltchaWidget } from '@/components/auth/AltchaWidget'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  emailStatusOptions,
  requestPasswordResetMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type { ProblemDetails } from '@/api/client/types.gen'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { AlertCircle, ArrowLeft, Loader2, MailCheck } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
import { problemDetail } from '@/lib/api-problem'
import { announceMutationFailure } from '@/lib/mutation-error-toast'
import { signInEmailSchema } from '@/lib/sign-in-email'
import { usePageTitle } from '@/hooks/usePageTitle'

const forgotPasswordSchema = z.object({
  email: signInEmailSchema,
})

type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>

export const ForgotPassword = () => {
  const { t } = useI18n()
  usePageTitle(t('auth.forgotTitle'))

  // The server only offers password reset when an email provider is
  // configured (request_password_reset returns 503 otherwise). Surface
  // that up front so the user isn't told "check your inbox" for an email
  // that will never arrive.
  const { data: emailStatus, isPending: isCheckingEmailStatus } =
    useQuery(emailStatusOptions())
  const resetUnavailable =
    !isCheckingEmailStatus && emailStatus?.password_reset_available === false
  const emailAvailable =
    !isCheckingEmailStatus && (emailStatus?.password_reset_available ?? false)
  const [captchaPayload, setCaptchaPayload] = useState<string | null>(null)
  const [captchaRequired, setCaptchaRequired] = useState(false)
  const [captchaReady, setCaptchaReady] = useState(true)
  const [captchaRefreshKey, setCaptchaRefreshKey] = useState(0)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const canSubmit = emailAvailable && (!captchaRequired || captchaReady)

  const form = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })

  // The request endpoint is enumeration-safe: it returns 200 whether or
  // not the account exists, but can still fail (e.g. 503 when email is
  // unconfigured, captcha rejection, rate limiting, or network/5xx errors).
  // A per-mutation onError replaces the app-wide default handler, so we
  // announce the failure explicitly and surface an inline alert.
  const requestReset = useMutation({
    ...requestPasswordResetMutation(),
    meta: { errorTitle: t('auth.resetRequestFailed') },
    onError: (error, _variables, _onMutateResult, context) => {
      const problem = error as unknown as ProblemDetails
      setSubmitError(problemDetail(error, t('auth.resetRequestFailedFallback')))
      announceMutationFailure(problem, context)
      setCaptchaPayload(null)
      setCaptchaRefreshKey((k) => k + 1)
    },
    onSuccess: () => {
      setSubmitError(null)
    },
  })

  // `mutate`, not `mutateAsync`: rejected requests are reported by `onError`
  // above and must not escape as an unhandled promise rejection.
  const handleSubmit = (data: ForgotPasswordFormData) => {
    if (captchaRequired && !captchaPayload) {
      return
    }
    setSubmitError(null)
    requestReset.mutate({
      body: {
        email: data.email,
        ...(captchaPayload ? { captcha_payload: captchaPayload } : {}),
      },
    })
  }

  return (
    <AuthSplitLayout>
      {requestReset.isSuccess ? (
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="mb-3 flex size-10 items-center justify-center rounded-full bg-primary/10">
              <MailCheck className="size-5 text-primary" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {t('auth.checkEmailTitle')}
            </h1>
            <p className="text-sm text-muted-foreground">
              If an account exists for{' '}
              <span className="font-medium text-foreground">
                {form.getValues('email')}
              </span>
              , we&apos;ve sent a link to reset your password. The link expires
              in 1 hour.
            </p>
          </div>
          <Button asChild variant="outline" className="w-full">
            <Link to="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t('auth.backToLogin')}
            </Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight">
              {t('auth.forgotTitle')}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t('auth.forgotDescription')}
            </p>
          </div>

          {resetUnavailable && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>{t('auth.resetUnavailable')}</AlertTitle>
              <AlertDescription>
                {t('auth.resetUnavailableHint')}
              </AlertDescription>
            </Alert>
          )}

          {submitError && (
            <Alert variant="destructive" role="alert">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>{t('auth.resetRequestFailed')}</AlertTitle>
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          )}

          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className="space-y-4"
            >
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
                        autoComplete="email"
                        disabled={requestReset.isPending || !emailAvailable}
                        {...field}
                        onChange={(e) => {
                          setSubmitError(null)
                          field.onChange(e)
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <AltchaWidget
                refreshKey={captchaRefreshKey}
                onPayloadChange={setCaptchaPayload}
                onStateChange={({ required, ready }) => {
                  setCaptchaRequired(required)
                  setCaptchaReady(ready)
                }}
              />
              <Button
                type="submit"
                className="w-full"
                disabled={requestReset.isPending || !canSubmit}
              >
                {requestReset.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t('auth.sendingResetLink')}
                  </>
                ) : isCheckingEmailStatus ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t('common.loading')}
                  </>
                ) : (
                  t('auth.sendResetLink')
                )}
              </Button>
            </form>
          </Form>

          <Button asChild variant="ghost" className="w-full">
            <Link to="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t('auth.backToLogin')}
            </Link>
          </Button>
        </div>
      )}
    </AuthSplitLayout>
  )
}
