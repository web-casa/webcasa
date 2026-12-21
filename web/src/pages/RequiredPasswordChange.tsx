// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  changeRequiredPasswordMutation,
  verifyMfaChallengeMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type { MfaSetupResponse } from '@/api/client'
import { AuthSplitLayout } from '@/components/auth/AuthSplitLayout'
import { Button } from '@/components/ui/button'
import { useI18n, type TranslationKey } from '@/i18n'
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
import { ScrollRegion } from '@/components/ui/scroll-region'
import { usePageTitle } from '@/hooks/usePageTitle'
import {
  PASSWORD_REQUIREMENTS,
  createPasswordSchema,
  passwordRequirementResults,
} from '@/lib/password-policy'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Check, Circle, Loader2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

function createRequiredPasswordChangeSchema(
  t: (key: TranslationKey) => string
) {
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

type RequiredPasswordChangeFormData = {
  newPassword: string
  confirmPassword: string
}

function createMfaCodeSchema(t: (key: TranslationKey) => string) {
  return z.object({
    code: z.string().regex(/^\d{6}$/, t('auth.mfaSixDigitError')),
  })
}

type MfaCodeFormData = {
  code: string
}

export function RequiredPasswordChange() {
  usePageTitle('Choose a new password')
  const { t } = useI18n()
  const navigate = useNavigate()
  const location = useLocation()
  const resumedSetup = (
    location.state as { mfaSetup?: MfaSetupResponse } | null
  )?.mfaSetup
  const [mfaSetup, setMfaSetup] = useState<MfaSetupResponse | null>(
    resumedSetup ?? null
  )
  const requiredPasswordChangeSchema = useMemo(
    () => createRequiredPasswordChangeSchema(t),
    [t]
  )
  const mfaCodeSchema = useMemo(() => createMfaCodeSchema(t), [t])
  const form = useForm<RequiredPasswordChangeFormData>({
    resolver: zodResolver(requiredPasswordChangeSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  })
  const newPassword = useWatch({ control: form.control, name: 'newPassword' })
  const requirementResults = passwordRequirementResults(newPassword)
  const mfaForm = useForm<MfaCodeFormData>({
    resolver: zodResolver(mfaCodeSchema),
    defaultValues: { code: '' },
  })
  useEffect(() => {
    if (form.formState.isSubmitted) void form.trigger()
    if (mfaForm.formState.isSubmitted) void mfaForm.trigger()
  }, [t, form, mfaForm])

  const changePassword = useMutation({
    ...changeRequiredPasswordMutation(),
    meta: { errorTitle: 'Password change failed' },
    onSuccess: (data) => {
      if (data.mfa_enrollment_required && data.mfa_setup) {
        setMfaSetup(data.mfa_setup)
        toast.success('Password changed. Set up MFA to continue.')
        return
      }
      toast.success('Password changed. Log in with your new password.')
      navigate('/', { replace: true })
    },
  })

  const verifyMfa = useMutation({
    ...verifyMfaChallengeMutation(),
    meta: { errorTitle: 'MFA verification failed' },
    onSuccess: () => {
      toast.success('MFA enabled successfully')
      navigate('/dashboard', { replace: true })
    },
  })

  const handleSubmit = async (data: RequiredPasswordChangeFormData) => {
    await changePassword.mutateAsync({
      body: { new_password: data.newPassword },
    })
  }

  if (mfaSetup) {
    return (
      <AuthSplitLayout maxWidthClassName="max-w-[440px]">
        <div className="space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight">
              Secure your administrator account
            </h1>
            <p className="text-sm text-muted-foreground">
              Scan this code with an authenticator app, save the recovery codes,
              then enter the current 6-digit code.
            </p>
          </div>

          <div className="space-y-5">
            <div className="flex justify-center">
              <img
                src={mfaSetup.qr_code}
                alt="QR code for multi-factor authentication"
                className="size-48 rounded-md border bg-white p-2"
              />
            </div>
            <div className="space-y-2 text-sm">
              <div className="font-medium">Manual setup key</div>
              <ScrollRegion
                className="rounded-md bg-muted p-3"
                regionLabel="Manual setup key, scrollable"
              >
                <code className="block w-max font-mono">
                  {mfaSetup.secret_key}
                </code>
              </ScrollRegion>
            </div>
            {mfaSetup.recovery_codes.length > 0 ? (
              <div className="space-y-2 text-sm">
                <div className="font-medium">Recovery codes</div>
                <p className="text-muted-foreground">
                  Store these somewhere safe. Each code can be used once.
                </p>
                <div className="grid grid-cols-2 gap-2 rounded-md bg-muted p-3 font-mono">
                  {mfaSetup.recovery_codes.map((code) => (
                    <code key={code}>{code}</code>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">
                <p className="text-destructive">
                  {t('auth.mfaRecoveryMissing')}
                </p>
                <Button asChild variant="outline" size="sm">
                  <Link to="/login">{t('auth.backToLogin')}</Link>
                </Button>
              </div>
            )}
            <Form {...mfaForm}>
              <form
                onSubmit={mfaForm.handleSubmit((data) =>
                  verifyMfa.mutate({ body: data })
                )}
                className="space-y-4"
              >
                <FormField
                  control={mfaForm.control}
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Verification code</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          placeholder="000000"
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
                    verifyMfa.isPending || mfaSetup.recovery_codes.length === 0
                  }
                >
                  {verifyMfa.isPending && (
                    <Loader2 className="size-4 animate-spin" />
                  )}
                  Verify and continue
                </Button>
              </form>
            </Form>
            <Button asChild variant="ghost" className="w-full">
              <Link to="/login">{t('auth.backToLogin')}</Link>
            </Button>
          </div>
        </div>
      </AuthSplitLayout>
    )
  }

  return (
    <AuthSplitLayout maxWidthClassName="max-w-[400px]">
      <div className="space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-balance text-2xl font-semibold tracking-tight">
            {t('auth.chooseNewPassword')}
          </h1>
          <p className="text-pretty text-base text-muted-foreground sm:text-sm">
            {t('auth.tempPasswordDescription')}
          </p>
        </div>

        <div className="space-y-4">
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className="space-y-5"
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
                        autoComplete="new-password"
                        placeholder={t('auth.passwordPlaceholder')}
                        disabled={changePassword.isPending}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {t('password.meetEveryReq')}
                    </FormDescription>
                    <FormMessage />
                    <ul role="list" className="grid gap-2 sm:grid-cols-2">
                      {PASSWORD_REQUIREMENTS.map((requirement, index) => {
                        const met = requirementResults[index]?.met ?? false
                        return (
                          <li
                            key={requirement.id}
                            className="flex items-baseline gap-2 text-base text-muted-foreground sm:text-sm"
                          >
                            {met ? (
                              <Check className="size-4 h-lh shrink-0 stroke-emerald-600" />
                            ) : (
                              <Circle className="size-4 h-lh shrink-0 stroke-muted-foreground" />
                            )}
                            <div>{t(requirement.labelKey)}</div>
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
                        autoComplete="new-password"
                        placeholder={t('auth.confirmPassword')}
                        disabled={changePassword.isPending}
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
                disabled={changePassword.isPending}
              >
                {changePassword.isPending && (
                  <Loader2 className="size-4 shrink-0 animate-spin" />
                )}
                {changePassword.isPending
                  ? t('auth.updatingPassword')
                  : t('auth.updatePassword')}
              </Button>
            </form>
          </Form>
          <Button asChild variant="ghost" className="w-full">
            <Link to="/login">{t('auth.backToLogin')}</Link>
          </Button>
        </div>
      </div>
    </AuthSplitLayout>
  )
}
