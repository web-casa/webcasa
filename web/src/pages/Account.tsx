// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  changePasswordSelfMutation,
  disableMfaMutation,
  getCurrentUserOptions,
  setupMfaMutation,
  updateSelfMutation,
  verifyAndEnableMfaMutation,
} from '@/api/client/@tanstack/react-query.gen'
import { SignOutOfAppsCard } from '@/components/account/SignOutOfAppsCard'
import { Button } from '@/components/ui/button'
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
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { LanguagePreferenceControl } from '@/components/i18n/LanguageSwitcher'
import { useI18n, type TranslationKey } from '@/i18n'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { usePageTitle } from '@/hooks/usePageTitle'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Circle, Loader2, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { SaveRow } from '@webcasa/ds'
import { toast } from 'sonner'
import { z } from 'zod'
import { MfaSetupResponse } from '@/api/client'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'
import {
  PASSWORD_REQUIREMENTS,
  createPasswordSchema,
  passwordRequirementResults,
} from '@/lib/password-policy'

function createAccountSchema(t: (key: TranslationKey) => string) {
  return z.object({
    name: z.string().min(2, t('account.err.nameMin')),
    email: z.string().email(t('account.err.invalidEmail')),
  })
}

type FormValues = {
  name: string
  email: string
}

// Change-password form. Current + new + confirm + optional MFA + revoke.
// Server enforces complexity (>=8 chars, etc.) so we only do the obvious
// client-side checks: non-empty current, min-8 new, confirm matches, MFA
// is exactly 6 digits when provided.
function createChangePasswordSchema(t: (key: TranslationKey) => string) {
  return z
    .object({
      current_password: z.string().min(1, t('password.err.currentRequired')),
      new_password: createPasswordSchema(t),
      confirm_password: z.string().min(1, t('password.err.confirmRequired')),
      mfa_code: z
        .string()
        .optional()
        .refine(
          (v) => !v || /^\d{6}$/.test(v) || v.length >= 8,
          t('auth.mfaCodeError')
        ),
      revoke_other_sessions: z.boolean(),
    })
    .refine((data) => data.new_password === data.confirm_password, {
      message: t('password.err.mismatch'),
      path: ['confirm_password'],
    })
    .refine((data) => data.new_password !== data.current_password, {
      message: t('password.err.sameAsCurrent'),
      path: ['new_password'],
    })
}

type PasswordValues = {
  current_password: string
  new_password: string
  confirm_password: string
  mfa_code?: string
  revoke_other_sessions: boolean
}

function createMfaVerifySchema(t: (key: TranslationKey) => string) {
  return z.object({
    code: z.string().length(6, t('account.err.codeSixDigits')),
  })
}

type MfaVerifyValues = { code: string }

// Disabling MFA accepts a recovery code too: someone who lost their
// authenticator must be able to turn MFA off with one. Current recovery
// codes are `XXXXX-XXXXX`; codes issued by older versions are 6 digits.
function createMfaDisableSchema(t: (key: TranslationKey) => string) {
  return z.object({
    code: z
      .string()
      .trim()
      .min(6, t('account.err.codeOrRecovery'))
      .max(32, t('account.err.codeOrRecovery')),
  })
}

type MfaDisableValues = { code: string }

// Current-password confirmation gate for MFA enrollment.
// Accounts with no password set (SSO-only) may leave this blank;
// the server skips the check for those accounts.
const mfaSetupPasswordSchema = z.object({
  current_password: z.string().optional(),
})

type MfaSetupPasswordValues = z.infer<typeof mfaSetupPasswordSchema>

export function Account() {
  const { setBreadcrumbs } = useBreadcrumbs()
  const { t } = useI18n()
  const queryClient = useQueryClient()

  const { data: user, isLoading } = useQuery({
    ...getCurrentUserOptions(),
  })
  const { refetch } = useAuth()
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  const [showMfaDialog, setShowMfaDialog] = useState(false)
  const [mfaSetupData, setMfaSetupData] = useState<MfaSetupResponse | null>(
    null
  )
  const [showDisableMfaDialog, setShowDisableMfaDialog] = useState(false)
  const [showMfaPasswordDialog, setShowMfaPasswordDialog] = useState(false)

  const accountSchema = useMemo(() => createAccountSchema(t), [t])
  const form = useForm<FormValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: user
      ? {
          name: user.name,
          email: user.email ?? '',
        }
      : {
          name: '',
          email: '',
        },
  })

  const { mutate: updateUser, isPending } = useMutation({
    ...updateSelfMutation(),
    meta: {
      errorTitle: t('account.toast.updateFailed'),
    },
    onSuccess: () => {
      toast.success(t('account.toast.updated'))
      // What was sent is now what is saved, so Save goes quiet again.
      form.reset(form.getValues())
      refetch()
    },
    onError: (error, variables) => {
      // Only email changes are step-up gated server-side, but it's safe to
      // intercept unconditionally — this only fires on an actual 428.
      if (handleSensitiveActionError(error, () => updateUser(variables))) {
        return
      }
      const problem = error as { detail?: string; message?: string }
      toast.error(
        problem.detail || problem.message || t('account.toast.updateFailed')
      )
    },
  })

  // Change-password form. Server requires current_password as the re-auth
  // gate; mfa_code is required iff the account has MFA enabled (we mirror
  // that with a conditional field below). revoke_other_sessions defaults to
  // false to match the backend default — checking it kicks every other
  // session on submit.
  const passwordSchema = useMemo(() => createChangePasswordSchema(t), [t])
  const passwordForm = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      current_password: '',
      new_password: '',
      confirm_password: '',
      mfa_code: '',
      revoke_other_sessions: false,
    },
  })
  useEffect(() => {
    if (passwordForm.formState.isSubmitted) void passwordForm.trigger()
  }, [t, passwordForm])
  const newPassword = useWatch({
    control: passwordForm.control,
    name: 'new_password',
  })
  const passwordStarted = newPassword.length > 0
  const requirementResults = passwordRequirementResults(newPassword)

  const { mutate: changePassword, isPending: isChangingPassword } = useMutation(
    {
      ...changePasswordSelfMutation(),
      meta: {
        errorTitle: t('account.toast.passwordFailed'),
      },
      onSuccess: () => {
        toast.success(t('account.toast.passwordChanged'))
        passwordForm.reset()
      },
    }
  )

  const mfaVerifySchema = useMemo(() => createMfaVerifySchema(t), [t])
  const mfaForm = useForm<MfaVerifyValues>({
    resolver: zodResolver(mfaVerifySchema),
    defaultValues: {
      code: '',
    },
  })

  const { mutate: setupMfa, isPending: isSettingUpMfa } = useMutation({
    ...setupMfaMutation(),
    meta: {
      errorTitle: t('account.toast.mfaSetupFailed'),
    },
    onSuccess: (data) => {
      setMfaSetupData(data)
      setShowMfaPasswordDialog(false)
      mfaSetupPasswordForm.reset()
      setShowMfaDialog(true)
    },
  })

  const onStartMfaSetup = (data: MfaSetupPasswordValues) => {
    setupMfa({
      body: {
        current_password: data.current_password || null,
      },
    })
  }

  const { mutate: verifyMfa, isPending: isVerifyingMfa } = useMutation({
    ...verifyAndEnableMfaMutation(),
    meta: {
      errorTitle: t('account.toast.mfaEnableFailed'),
    },
    onSuccess: () => {
      toast.success(t('account.toast.mfaEnabled'))
      setShowMfaDialog(false)
      refetch()
    },
  })

  const mfaDisableSchema = useMemo(() => createMfaDisableSchema(t), [t])
  const mfaDisableForm = useForm<MfaDisableValues>({
    resolver: zodResolver(mfaDisableSchema),
    defaultValues: {
      code: '',
    },
  })

  const mfaSetupPasswordForm = useForm<MfaSetupPasswordValues>({
    resolver: zodResolver(mfaSetupPasswordSchema),
    defaultValues: {
      current_password: '',
    },
  })

  const { mutate: disableMfa, isPending: isDisablingMfa } = useMutation({
    ...disableMfaMutation(),
    meta: {
      errorTitle: t('account.toast.mfaDisableFailed'),
    },
    onSuccess: () => {
      toast.success(t('account.toast.mfaDisabled'))
      setShowDisableMfaDialog(false)
      refetch()
      queryClient.invalidateQueries({
        queryKey: getCurrentUserOptions().queryKey,
      })
      mfaDisableForm.reset()
    },
  })

  useEffect(() => {
    setBreadcrumbs([{ label: t('account.title'), kind: 'static' }])
  }, [setBreadcrumbs, t])

  usePageTitle(t('account.title'))

  function onSubmit(data: FormValues) {
    updateUser({
      body: data,
    })
  }

  const onChangePassword = (data: PasswordValues) => {
    changePassword({
      body: {
        current_password: data.current_password,
        new_password: data.new_password,
        // Empty string = "no MFA code provided." Server treats this as
        // missing for MFA-enabled users and rejects with MfaCodeRequired,
        // which is correct.
        mfa_code: data.mfa_code?.length ? data.mfa_code : null,
        revoke_other_sessions: data.revoke_other_sessions,
      },
    })
  }

  const onVerifyMfa = (data: MfaVerifyValues) => {
    verifyMfa({
      body: { code: data.code },
    })
  }

  const onDisableMfa = (data: MfaDisableValues) => {
    disableMfa({
      body: { code: data.code },
    })
  }

  if (isLoading) {
    return <AccountSkeleton />
  }

  return (
    <div className="w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {verificationDialog}
      <Card>
        <CardHeader>
          <CardTitle>{t('account.preferencesTitle')}</CardTitle>
          <CardDescription>{t('account.preferencesDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-sm font-medium">{t('language.label')}</div>
            <div className="text-xs text-muted-foreground">
              {t('language.description')}
            </div>
          </div>
          <LanguagePreferenceControl />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t('account.title')}</CardTitle>
          <CardDescription>{t('account.subtitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('account.field.name')}</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('account.field.email')}</FormLabel>
                    <FormControl>
                      <Input {...field} type="email" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {/* Role — read-only. The user can't change their own role
                  here; that requires an admin via /users. Surfacing it
                  reduces the "what permissions do I have?" question that
                  drives a lot of console support traffic. */}
              {user?.role && (
                <div className="space-y-2">
                  <FormLabel>{t('account.roleLabel')}</FormLabel>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={user.role === 'admin' ? 'default' : 'secondary'}
                    >
                      {user.role}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {t('account.roleChangeHint')}
                    </span>
                  </div>
                </div>
              )}
              <SaveRow dirty={form.formState.isDirty} saving={isPending} />
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('account.password.title')}</CardTitle>
          <CardDescription>
            {user?.mfa_enabled
              ? t('account.password.descriptionMfa')
              : t('account.password.description')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...passwordForm}>
            <form
              onSubmit={passwordForm.handleSubmit(onChangePassword)}
              className="space-y-4"
            >
              <FormField
                control={passwordForm.control}
                name="current_password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('account.password.currentLabel')}</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        autoComplete="current-password"
                        disabled={isChangingPassword}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={passwordForm.control}
                name="new_password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('account.password.newLabel')}</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        autoComplete="new-password"
                        disabled={isChangingPassword}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                    <ul
                      role="list"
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
                              <Check className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
                            ) : passwordStarted ? (
                              <X className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
                            ) : (
                              <Circle className="h-3.5 w-3.5 shrink-0 stroke-[2]" />
                            )}
                            <span>{t(requirement.labelKey)}</span>
                          </li>
                        )
                      })}
                    </ul>
                  </FormItem>
                )}
              />
              <FormField
                control={passwordForm.control}
                name="confirm_password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('account.password.confirmLabel')}</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        autoComplete="new-password"
                        disabled={isChangingPassword}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {user?.mfa_enabled && (
                <FormField
                  control={passwordForm.control}
                  name="mfa_code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('account.password.mfaLabel')}</FormLabel>
                      <FormControl>
                        <Input
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          placeholder={t('account.password.mfaPlaceholder')}
                          disabled={isChangingPassword}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              <FormField
                control={passwordForm.control}
                name="revoke_other_sessions"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start space-x-2 space-y-0">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        disabled={isChangingPassword}
                      />
                    </FormControl>
                    <div className="space-y-0.5 leading-none">
                      <FormLabel className="font-normal cursor-pointer">
                        {t('account.password.revokeLabel')}
                      </FormLabel>
                      <p className="text-xs text-muted-foreground">
                        {t('account.password.revokeHelp')}
                      </p>
                    </div>
                  </FormItem>
                )}
              />
              <div className="flex justify-end">
                <Button type="submit" disabled={isChangingPassword}>
                  {isChangingPassword && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {t('account.password.submit')}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('account.mfa.title')}</CardTitle>
          <CardDescription>{t('account.mfa.description')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {user?.mfa_enabled ? (
            <div className="space-y-4">
              <Alert>
                <AlertDescription>
                  {t('account.mfa.enabledBanner')}
                </AlertDescription>
              </Alert>
              <Button
                variant="destructive"
                onClick={() => setShowDisableMfaDialog(true)}
                disabled={isDisablingMfa}
              >
                {isDisablingMfa && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {t('account.mfa.disable')}
              </Button>
            </div>
          ) : (
            <Button
              onClick={() => setShowMfaPasswordDialog(true)}
              disabled={isSettingUpMfa}
            >
              {isSettingUpMfa && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {t('account.mfa.setup')}
            </Button>
          )}
        </CardContent>
      </Card>

      <SignOutOfAppsCard />

      {/* Current-password confirmation before generating a new MFA secret.
          SSO-only accounts (no local password) may leave the field empty;
          the server skips the check when no password hash is set. */}
      <Dialog
        open={showMfaPasswordDialog}
        onOpenChange={(open) => {
          setShowMfaPasswordDialog(open)
          if (!open) mfaSetupPasswordForm.reset()
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('account.mfa.confirmIdentityTitle')}</DialogTitle>
            <DialogDescription>
              {t('account.mfa.confirmIdentityDesc')}
            </DialogDescription>
          </DialogHeader>
          <Form {...mfaSetupPasswordForm}>
            <form
              onSubmit={mfaSetupPasswordForm.handleSubmit(onStartMfaSetup)}
              className="space-y-4"
            >
              <FormField
                control={mfaSetupPasswordForm.control}
                name="current_password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('account.mfa.currentPasswordLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="password"
                        placeholder={t(
                          'account.mfa.currentPasswordPlaceholder'
                        )}
                        autoComplete="current-password"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowMfaPasswordDialog(false)
                    mfaSetupPasswordForm.reset()
                  }}
                >
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={isSettingUpMfa}>
                  {isSettingUpMfa && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {t('common.continue')}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={showMfaDialog} onOpenChange={setShowMfaDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('account.mfa.setupDialogTitle')}</DialogTitle>
            <DialogDescription>
              {t('account.mfa.setupDialogDesc')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {mfaSetupData?.qr_code && (
              <div className="flex justify-center">
                <img
                  src={mfaSetupData.qr_code}
                  alt={t('account.mfa.qrAlt')}
                  className="w-48 h-48"
                />
              </div>
            )}
            <div className="text-sm text-muted-foreground text-center">
              {t('account.mfa.manualEntryHint')}
              <br />
              <code className="inline-block max-w-full break-all font-mono bg-muted px-2 py-1 rounded">
                {mfaSetupData?.secret_key}
              </code>
            </div>
            {mfaSetupData?.recovery_codes?.length ? (
              <div className="space-y-2 text-sm">
                <div className="font-medium">
                  {t('account.mfa.recoveryCodesTitle')}
                </div>
                <p className="text-muted-foreground">
                  {t('account.mfa.recoveryCodesDesc')}
                </p>
                <div className="grid grid-cols-2 gap-2 rounded-md bg-muted p-3 font-mono">
                  {mfaSetupData.recovery_codes.map((code) => (
                    <code key={code}>{code}</code>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm text-destructive">
                {t('account.mfa.recoveryCodesUnavailable')}
              </p>
            )}
            <Form {...mfaForm}>
              <form
                onSubmit={mfaForm.handleSubmit(onVerifyMfa)}
                className="space-y-4"
              >
                <FormField
                  control={mfaForm.control}
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('account.mfa.verificationCodeLabel')}
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder={t(
                            'account.mfa.verificationCodePlaceholder'
                          )}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    disabled={
                      isVerifyingMfa || !mfaSetupData?.recovery_codes?.length
                    }
                  >
                    {isVerifyingMfa && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    {t('account.mfa.verifyAndEnable')}
                  </Button>
                </div>
              </form>
            </Form>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={showDisableMfaDialog}
        onOpenChange={setShowDisableMfaDialog}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('account.mfa.disableDialogTitle')}</DialogTitle>
            <DialogDescription>
              {t('account.mfa.disableDialogDesc')}
            </DialogDescription>
          </DialogHeader>
          <Form {...mfaDisableForm}>
            <form
              onSubmit={mfaDisableForm.handleSubmit(onDisableMfa)}
              className="space-y-4"
            >
              <FormField
                control={mfaDisableForm.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('account.mfa.verificationCodeLabel')}
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder={t('account.mfa.disableCodePlaceholder')}
                        maxLength={32}
                        autoCapitalize="characters"
                        autoComplete="one-time-code"
                        spellCheck={false}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowDisableMfaDialog(false)
                    mfaDisableForm.reset()
                  }}
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={isDisablingMfa}
                >
                  {isDisablingMfa && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {t('account.mfa.disableConfirm')}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function AccountSkeleton() {
  return (
    <div className="w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <Card>
        <CardHeader>
          <Skeleton className="h-8 w-[200px]" />
          <Skeleton className="h-4 w-[300px]" />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Skeleton className="h-4 w-[100px]" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-4 w-[100px]" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="flex justify-end">
            <Skeleton className="h-10 w-[120px]" />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
