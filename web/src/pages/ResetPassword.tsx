// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { WebCasaMark } from '@/components/brand/WebCasaMark'
import { LanguageTogglePill } from '@/components/i18n/LanguageSwitcher'
import { Button } from '@/components/ui/button'
import { useI18n, type TranslationKey } from '@/i18n'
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { resetPasswordMutation } from '@/api/client/@tanstack/react-query.gen'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { AlertCircle, ArrowLeft, Check, Circle, Loader2, X } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { usePageTitle } from '@/hooks/usePageTitle'
import { cn } from '@/lib/utils'
import {
  PASSWORD_REQUIREMENTS,
  createPasswordSchema,
  passwordRequirementResults,
} from '@/lib/password-policy'

function createResetPasswordSchema(t: (key: TranslationKey) => string) {
  return z
    .object({
      newPassword: createPasswordSchema(t),
      confirmPassword: z.string(),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
      message: t('password.err.mismatch'),
      path: ['confirmPassword'],
    })
}

type ResetPasswordFormData = {
  newPassword: string
  confirmPassword: string
}

export const ResetPassword = () => {
  usePageTitle('Reset password')
  const { t } = useI18n()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''

  const resetPasswordSchema = useMemo(() => createResetPasswordSchema(t), [t])

  const form = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  })
  useEffect(() => {
    if (form.formState.isSubmitted) void form.trigger()
  }, [t, form])
  const newPassword = useWatch({ control: form.control, name: 'newPassword' })
  const passwordStarted = newPassword.length > 0
  const requirementResults = passwordRequirementResults(newPassword)

  const resetPassword = useMutation({
    ...resetPasswordMutation(),
    meta: { errorTitle: 'Password reset failed' },
    onSuccess: () => {
      toast.success('Password reset. You can now log in.')
      // Root renders the login screen when logged out (there is no
      // dedicated /login route — ProtectedLayout shows <Login /> on the
      // unauthenticated root).
      navigate('/', { replace: true })
    },
  })

  const handleSubmit = async (data: ResetPasswordFormData) => {
    if (resetPassword.isPending) return
    await resetPassword.mutateAsync({
      body: { token, new_password: data.newPassword },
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

        {token ? (
          <Card className="w-full max-w-sm">
            <CardHeader>
              <CardTitle className="text-2xl">{t('auth.resetTitle')}</CardTitle>
              <CardDescription>{t('auth.resetDescription')}</CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(handleSubmit)}
                  className="space-y-4"
                >
                  <FormField
                    control={form.control}
                    name="newPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('auth.newPassword')}</FormLabel>
                        <FormControl>
                          <Input
                            type="password"
                            placeholder={t('auth.passwordPlaceholder')}
                            autoComplete="new-password"
                            disabled={
                              resetPassword.isPending ||
                              form.formState.isSubmitting
                            }
                            {...field}
                          />
                        </FormControl>
                        <FormDescription className="sr-only">
                          Password must meet all complexity requirements listed
                          below.
                        </FormDescription>
                        <FormMessage />
                        <ul
                          role="list"
                          aria-live="polite"
                          aria-label="Password requirements"
                          className="grid gap-1.5 pt-2 sm:grid-cols-2"
                        >
                          {PASSWORD_REQUIREMENTS.map((requirement, index) => {
                            const met = requirementResults[index]?.met ?? false
                            return (
                              <li
                                key={requirement.id}
                                className={cn(
                                  'flex items-center gap-1.5 text-xs transition-colors',
                                  met
                                    ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                    : passwordStarted
                                      ? 'text-rose-700 dark:text-rose-500 font-medium'
                                      : 'text-muted-foreground'
                                )}
                              >
                                {met ? (
                                  <Check
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5 shrink-0 stroke-[2.5]"
                                  />
                                ) : passwordStarted ? (
                                  <X
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5 shrink-0 stroke-[2.5]"
                                  />
                                ) : (
                                  <Circle
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5 shrink-0 stroke-[2]"
                                  />
                                )}
                                <span>{t(requirement.labelKey)}</span>
                                <span className="sr-only">
                                  {met
                                    ? t('password.reqMetSr')
                                    : passwordStarted
                                      ? t('password.reqNotMetSr')
                                      : t('password.reqUncheckedSr')}
                                </span>
                              </li>
                            )
                          })}
                        </ul>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="confirmPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('auth.confirmPassword')}</FormLabel>
                        <FormControl>
                          <Input
                            type="password"
                            placeholder={t('auth.confirmPassword')}
                            autoComplete="new-password"
                            disabled={
                              resetPassword.isPending ||
                              form.formState.isSubmitting
                            }
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={
                      resetPassword.isPending || form.formState.isSubmitting
                    }
                  >
                    {resetPassword.isPending || form.formState.isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {t('auth.resettingPassword')}
                      </>
                    ) : (
                      t('auth.resetTitle')
                    )}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        ) : (
          <Card className="w-full max-w-sm">
            <CardHeader>
              <CardTitle className="text-2xl">
                {t('auth.invalidResetLinkTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>{t('auth.invalidResetLinkTitle')}</AlertTitle>
                <AlertDescription>
                  {t('auth.invalidResetLinkDesc')}
                </AlertDescription>
              </Alert>
              <Button asChild variant="outline" className="w-full">
                <Link to="/forgot-password">{t('auth.requestNewLink')}</Link>
              </Button>
            </CardContent>
          </Card>
        )}

        <Button asChild variant="ghost" className="w-full">
          <Link to="/">
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t('auth.backToLogin')}
          </Link>
        </Button>
      </div>
    </div>
  )
}
