// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

'use client'

import { resetUserMfaMutation } from '@/api/client/@tanstack/react-query.gen'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { useI18n } from '@/i18n'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Loader2, ShieldOff } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { resetMfaSuccessMessage } from './reset-mfa-message'

export interface ResetMfaTarget {
  id: number
  name: string
  email: string
}

interface ResetMfaDialogProps {
  /** User whose second factor is removed. `null` keeps the dialog closed. */
  user: ResetMfaTarget | null
  onClose: () => void
}

/**
 * Remove another user's second factor.
 *
 * The recovery path for a user who lost both their authenticator and their
 * recovery codes. Their password is kept: they sign in with it and enroll
 * again. When instance policy refuses that password sign-in for an admin
 * without MFA, the dialog stays open to say so instead of letting the
 * administrator find out from the user's failed login.
 */
export function ResetMfaDialog({ user, onClose }: ResetMfaDialogProps) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  const [errorState, setErrorState] = useState<
    { kind: 'server'; message: string } | { kind: 'fallback' } | null
  >(null)
  // Keyed by the user it applies to, so the warning is never shown under
  // another user's name.
  const [blockedUserId, setBlockedUserId] = useState<number | null>(null)

  const displayName = user?.name || user?.email || t('resetMfa.thisUser')

  const resetMfa = useMutation({
    ...resetUserMfaMutation(),
    onSuccess: (data, variables) => {
      setErrorState(null)
      // Generated query keys are `[{ _id: 'listUsers', ...options }]`; match on
      // `_id` so every listUsers query (list page, detail page) refreshes.
      queryClient.invalidateQueries({
        predicate: (query) =>
          (query.queryKey[0] as { _id?: string } | undefined)?._id ===
          'listUsers',
      })
      toast.success(
        resetMfaSuccessMessage(displayName, data.sessions_revoked, t)
      )
      if (data.password_sign_in_blocked) {
        setBlockedUserId(variables.path.user_id)
        return
      }
      finish()
    },
    onError: (err, variables) => {
      if (handleSensitiveActionError(err, () => resetMfa.mutate(variables)))
        return
      const problem = err as { detail?: string; message?: string }
      const serverMessage = problem.detail || problem.message
      setErrorState(
        serverMessage
          ? { kind: 'server', message: serverMessage }
          : { kind: 'fallback' }
      )
    },
  })

  function finish() {
    setErrorState(null)
    setBlockedUserId(null)
    resetMfa.reset()
    onClose()
  }

  const close = () => {
    // Let a reset in flight report its outcome in this dialog.
    if (resetMfa.isPending) return
    finish()
  }

  const errorMessage =
    errorState?.kind === 'server'
      ? errorState.message
      : errorState?.kind === 'fallback'
        ? t('resetMfa.errorFallback')
        : null

  const passwordSignInBlocked = user !== null && blockedUserId === user.id

  return (
    <>
      {verificationDialog}
      <Dialog open={user !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent
          className="sm:max-w-lg"
          onInteractOutside={(e) => {
            if (resetMfa.isPending) e.preventDefault()
          }}
          onEscapeKeyDown={(e) => {
            if (resetMfa.isPending) e.preventDefault()
          }}
        >
          {passwordSignInBlocked ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  {t('resetMfa.removedTitle', { name: displayName })}
                </DialogTitle>
                <DialogDescription>
                  {t('resetMfa.removedDescription')}
                </DialogDescription>
              </DialogHeader>
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  {t('resetMfa.adminPolicyPrefix')}
                  <code className="font-mono text-xs">
                    require_mfa_for_admins
                  </code>
                  {t('resetMfa.adminPolicySuffix', { name: displayName })}
                </AlertDescription>
              </Alert>
              <DialogFooter>
                <Button onClick={finish}>{t('common.done')}</Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>
                  {t('resetMfa.confirmTitle', { name: displayName })}
                </DialogTitle>
                <DialogDescription>
                  {t('resetMfa.confirmDescription', {
                    target: user?.email || displayName,
                  })}
                </DialogDescription>
              </DialogHeader>
              <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                <li>{t('resetMfa.bullet1')}</li>
                <li>{t('resetMfa.bullet2')}</li>
                <li>{t('resetMfa.bullet3')}</li>
                <li>{t('resetMfa.bullet4')}</li>
              </ul>
              {errorMessage && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>{errorMessage}</AlertDescription>
                </Alert>
              )}
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={close}
                  disabled={resetMfa.isPending}
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  variant="destructive"
                  onClick={() =>
                    user && resetMfa.mutate({ path: { user_id: user.id } })
                  }
                  disabled={resetMfa.isPending}
                >
                  {resetMfa.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldOff className="mr-2 h-4 w-4" />
                  )}
                  {t('resetMfa.confirmButton')}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
