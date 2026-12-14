// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { WebCasaMark } from '@/components/brand/WebCasaMark'
import { LanguageTogglePill } from '@/components/i18n/LanguageSwitcher'
import { useState } from 'react'
import { AltchaWidget } from '@/components/auth/AltchaWidget'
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
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  emailStatusOptions,
  requestPasswordResetMutation,
} from '@/api/client/@tanstack/react-query.gen'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { AlertCircle, ArrowLeft, Loader2, MailCheck } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'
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

  const canSubmit = emailAvailable && (!captchaRequired || captchaReady)

  const form = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })

  // The request endpoint is enumeration-safe: it returns 200 whether or
  // not the account exists. The only error path is 503 (email provider
  // not configured), which the global mutation handler toasts — and we
  // also pre-gate the form on `resetAvailable` so it rarely fires.
  const requestReset = useMutation({
    ...requestPasswordResetMutation(),
    meta: { errorTitle: 'Could not send reset link' },
    onError: () => {
      setCaptchaPayload(null)
      setCaptchaRefreshKey((k) => k + 1)
    },
  })

  const handleSubmit = async (data: ForgotPasswordFormData) => {
    if (captchaRequired && !captchaPayload) {
      return
    }
    await requestReset.mutateAsync({
      body: {
        email: data.email,
        ...(captchaPayload ? { captcha_payload: captchaPayload } : {}),
      },
    })
  }

  return (
    <div className="wc-auth-stage relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-background p-4">
      <div className="wc-bg-grid" aria-hidden="true" />
      <div className="fixed right-4 top-4 z-20">
        <LanguageTogglePill />
      </div>
      <div className="wc-enter relative z-10 w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center space-y-4">
          <div className="flex items-center gap-2.5">
            <WebCasaMark className="size-10 rounded-xl" />
            <span className="text-xl font-bold tracking-tight">Web.Casa</span>
          </div>
        </div>

        {requestReset.isSuccess ? (
          <Card className="w-full max-w-sm">
            <CardHeader>
              <div className="mb-2 flex size-10 items-center justify-center rounded-full bg-primary/10">
                <MailCheck className="size-5 text-primary" />
              </div>
              <CardTitle className="text-2xl">
                {t('auth.checkEmailTitle')}
              </CardTitle>
              <CardDescription>
                If an account exists for{' '}
                <span className="font-medium text-foreground">
                  {form.getValues('email')}
                </span>
                , we&apos;ve sent a link to reset your password. The link
                expires in 1 hour.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline" className="w-full">
                <Link to="/">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  {t('auth.backToLogin')}
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card className="w-full max-w-sm">
            <CardHeader>
              <CardTitle className="text-2xl">
                {t('auth.forgotTitle')}
              </CardTitle>
              <CardDescription>{t('auth.forgotDescription')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {resetUnavailable && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>{t('auth.resetUnavailable')}</AlertTitle>
                  <AlertDescription>
                    {t('auth.resetUnavailableHint')}
                  </AlertDescription>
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
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
