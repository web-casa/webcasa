// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { verifyStepUp, type ProblemDetails } from '@/api/client'
import { useI18n } from '@/i18n'
import { canCloseSensitiveActionDialog } from '@/lib/sensitiveActionProblem'
import { AlertCircle, KeyRound, Loader2 } from 'lucide-react'
import { FormEvent, useState } from 'react'
import { Link } from 'react-router'

type VerificationError =
  | { kind: 'codeRequired' }
  | { kind: 'failed' }
  | { kind: 'server'; message: string }

interface SensitiveActionVerificationDialogProps {
  open: boolean
  mfaSetupRequired: boolean
  onOpenChange: (open: boolean) => void
  onVerified: () => void
}

export function SensitiveActionVerificationDialog({
  open,
  mfaSetupRequired,
  onOpenChange,
  onVerified,
}: SensitiveActionVerificationDialogProps) {
  const { t } = useI18n()
  const [code, setCode] = useState('')
  const [error, setError] = useState<VerificationError | null>(null)
  const [isVerifying, setIsVerifying] = useState(false)

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !canCloseSensitiveActionDialog(isVerifying)) return
    if (!nextOpen) {
      setCode('')
      setError(null)
    }
    onOpenChange(nextOpen)
  }

  const verify = async (event: FormEvent) => {
    event.preventDefault()
    const trimmedCode = code.trim()
    if (!trimmedCode) {
      setError({ kind: 'codeRequired' })
      return
    }

    setIsVerifying(true)
    setError(null)
    try {
      const response = await verifyStepUp({ body: { code: trimmedCode } })
      if (response.error) {
        const problem = response.error as ProblemDetails
        if (problem?.detail) {
          setError({ kind: 'server', message: problem.detail })
        } else {
          setError({ kind: 'failed' })
        }
        return
      }
      setCode('')
      setError(null)
      onVerified()
    } catch (verificationError) {
      if (
        verificationError instanceof Error &&
        verificationError.message.trim().length > 0
      ) {
        setError({ kind: 'server', message: verificationError.message })
      } else {
        setError({ kind: 'failed' })
      }
    } finally {
      setIsVerifying(false)
    }
  }

  const errorMessage =
    error === null
      ? null
      : error.kind === 'codeRequired'
        ? t('sensitiveAction.error.codeRequired')
        : error.kind === 'failed'
          ? t('sensitiveAction.error.failed')
          : error.message

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        onEscapeKeyDown={(event) => {
          if (isVerifying) event.preventDefault()
        }}
        onPointerDownOutside={(event) => {
          if (isVerifying) event.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5" />
            {t('sensitiveAction.title')}
          </DialogTitle>
          <DialogDescription>
            {t('sensitiveAction.description')}
          </DialogDescription>
        </DialogHeader>

        {/* Only reachable when an operator has registered a policy that
            mandates MFA enrolment. The default policy no longer demands
            step-up from users with no enrolled factor — that was a dead end
            for anyone who hadn't set up MFA, and on a fresh instance it left
            the first admin unable to create an API key at all. Kept so a
            stricter custom authorizer still renders something actionable. */}
        {mfaSetupRequired ? (
          <div className="space-y-4">
            <Alert variant="warning">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {t('sensitiveAction.mfaRequired')}
              </AlertDescription>
            </Alert>
            <DialogFooter>
              <Button variant="outline" onClick={() => handleOpenChange(false)}>
                {t('sensitiveAction.cancel')}
              </Button>
              <Button asChild>
                <Link to="/account" onClick={() => handleOpenChange(false)}>
                  {t('sensitiveAction.configureMfa')}
                </Link>
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={verify} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="sensitive-action-code">
                {t('sensitiveAction.codeLabel')}
              </Label>
              <Input
                id="sensitive-action-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                autoComplete="one-time-code"
                autoFocus
                disabled={isVerifying}
              />
            </div>
            {errorMessage && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={isVerifying}
              >
                {t('sensitiveAction.cancel')}
              </Button>
              <Button type="submit" disabled={isVerifying}>
                {isVerifying && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {t('sensitiveAction.verifyAndContinue')}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
