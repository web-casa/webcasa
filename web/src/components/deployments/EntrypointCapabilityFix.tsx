// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { SuggestedFix } from '@/api/client'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import {
  allowsAll,
  useContainerSecurity,
  withCapabilities,
} from '@/hooks/useContainerSecurity'
import { useI18n, type TranslateFn } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import { useMutation } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'

/** The setting was saved; starting the new deployment failed. */
class RedeployError extends Error {
  constructor(readonly reason: unknown) {
    super('Could not start the redeploy')
  }
}

function names(capabilities: readonly string[], t: TranslateFn): string {
  if (capabilities.length === 0) return ''
  return capabilities.reduce((list, item) =>
    t('deployFixes.capability.join', { list, item })
  )
}

/**
 * The fix for a deployment whose entrypoint needs a Linux capability: allow
 * it for the project (audited, after a confirmation) and redeploy the same
 * source in one action, or change the image. Never applied on its own.
 */
export function EntrypointCapabilityFix({
  projectId,
  fix,
  settingsHref,
  onRedeploy,
}: {
  projectId: number
  fix: SuggestedFix
  /** The project's container security section. */
  settingsHref: string
  /** Redeploys the failed deployment's source; absent when it cannot be. */
  onRedeploy?: () => Promise<void>
}) {
  const { t } = useI18n()
  const { query, save, handleSensitiveActionError, verificationDialog } =
    useContainerSecurity(projectId)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)
  const capabilities = fix.allow_capabilities
  const label = names(capabilities, t)
  const current = query.data?.allowed_capabilities ?? []
  const alreadyAllowed =
    query.data !== undefined && allowsAll(current, capabilities)

  const apply = useMutation({
    retry: false,
    mutationFn: async () => {
      if (!query.data) {
        throw new Error(t('deployFixes.capability.securityNotLoaded'))
      }
      if (!allowsAll(query.data.allowed_capabilities, capabilities)) {
        await save.mutateAsync({
          allowed: withCapabilities(
            query.data.allowed_capabilities,
            capabilities
          ),
          expected: query.data.allowed_capabilities,
          acknowledgeRisks: true,
        })
      }
      if (!onRedeploy) return
      try {
        await onRedeploy()
      } catch (reason) {
        throw new RedeployError(reason)
      }
    },
    onSuccess: () => {
      setConfirmOpen(false)
      setAcknowledged(false)
      toast.success(
        onRedeploy
          ? t('deployFixes.capability.toastAllowedRedeployed', {
              capabilities: label,
            })
          : t('deployFixes.capability.toastAllowed', { capabilities: label })
      )
    },
    onError: (error) => {
      if (error instanceof RedeployError) {
        setConfirmOpen(false)
        toast.error(
          t('deployFixes.capability.toastRedeployFailed', {
            capabilities: label,
          }),
          {
            description: problemDetail(
              error.reason,
              t('deployFixes.capability.redeployFallback')
            ),
          }
        )
        return
      }
      if (handleSensitiveActionError(error, () => apply.mutate())) return
      toast.error(
        t('deployFixes.capability.toastAllowFailed', { capabilities: label }),
        {
          description: problemDetail(
            error,
            t('deployFixes.capability.tryAgain')
          ),
        }
      )
    },
  })

  if (capabilities.length === 0) {
    return (
      <div
        className="space-y-1 rounded-md border bg-background p-3 text-sm"
        data-testid="entrypoint-capability-fix"
      >
        <p>
          {t('deployFixes.capability.notAllowedPrefix')}{' '}
          <code>{names(fix.not_allowed_capabilities, t)}</code>
          {t('deployFixes.capability.notAllowedSuffix')}
        </p>
        <p className="text-muted-foreground">{fix.image_fix}</p>
      </div>
    )
  }

  const step = save.isPending
    ? t('deployFixes.capability.stepAllowing', { capabilities: label })
    : apply.isPending
      ? t('deployFixes.capability.stepRedeploying')
      : null
  const actionLabel = alreadyAllowed
    ? t('deployFixes.capability.actionRedeploy')
    : onRedeploy
      ? t('deployFixes.capability.actionAllowAndRedeploy', {
          capabilities: label,
        })
      : t('deployFixes.capability.actionAllow', { capabilities: label })

  return (
    <div
      className="space-y-2 rounded-md border bg-background p-3 text-sm"
      data-testid="entrypoint-capability-fix"
    >
      <p>
        {t('deployFixes.capability.needsPrefix')} <code>{label}</code>
        {fix.verified
          ? t('deployFixes.capability.needsSuffixVerified')
          : t('deployFixes.capability.needsSuffixUnverified')}
      </p>
      {query.isPending && <Skeleton className="h-7 w-72" />}
      {query.data && !query.data.can_edit && (
        <p className="text-muted-foreground" role="note">
          {query.data.edit_requirement}{' '}
          {t('deployFixes.capability.askAdminPrefix', { capabilities: label })}{' '}
          <Link to={settingsHref} className="underline underline-offset-4">
            {t('deployFixes.capability.containerSecurityLink')}
          </Link>
          {t('deployFixes.capability.orChangeImage', {
            imageFix: fix.image_fix,
          })}
        </p>
      )}
      {query.isError && (
        <p className="text-muted-foreground" role="note">
          {t('deployFixes.capability.checkErrorPrefix', {
            capabilities: label,
          })}{' '}
          <Link to={settingsHref} className="underline underline-offset-4">
            {t('deployFixes.capability.containerSecurityLink')}
          </Link>{' '}
          {t('deployFixes.capability.checkErrorSuffix', {
            imageFix: fix.image_fix,
          })}
        </p>
      )}
      {query.data?.can_edit && (
        <Button
          type="button"
          size="sm"
          className="h-7"
          disabled={apply.isPending || (alreadyAllowed && !onRedeploy)}
          onClick={() => {
            if (alreadyAllowed) apply.mutate()
            else {
              setAcknowledged(false)
              setConfirmOpen(true)
            }
          }}
        >
          {apply.isPending && (
            <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
          )}
          {actionLabel}
        </Button>
      )}
      {alreadyAllowed && !apply.isPending && (
        <p className="text-xs text-muted-foreground">
          {t('deployFixes.capability.alreadyAllowedNote', {
            capabilities: label,
          })}
        </p>
      )}
      {step && (
        <p className="text-xs text-muted-foreground" role="status">
          {step}
        </p>
      )}
      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!open && !apply.isPending) setConfirmOpen(false)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {onRedeploy
                ? t('deployFixes.capability.dialogTitleRedeploy', {
                    capabilities: label,
                  })
                : t('deployFixes.capability.dialogTitleAllow', {
                    capabilities: label,
                  })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('deployFixes.capability.dialogDescription', {
                capabilities: label,
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3 text-sm">
            <p>
              <span className="font-medium">
                {t('deployFixes.capability.tradeOffLabel')}
              </span>
              {t('deployFixes.capability.tradeOffBody')}
            </p>
            <p className="text-muted-foreground">
              <span className="font-medium">
                {t('deployFixes.capability.keepHardeningLabel')}
              </span>
              {fix.image_fix}
            </p>
            {onRedeploy && (
              <p className="text-muted-foreground">
                {t('deployFixes.capability.redeploySameSourceNote')}
              </p>
            )}
            <div className="flex items-start gap-2">
              <Checkbox
                id="acknowledge-entrypoint-capability"
                checked={acknowledged}
                onCheckedChange={(value) => setAcknowledged(value === true)}
                disabled={apply.isPending}
              />
              <label htmlFor="acknowledge-entrypoint-capability">
                {t('deployFixes.capability.acknowledgeLabel')}
              </label>
            </div>
            {step && (
              <p className="text-xs text-muted-foreground" role="status">
                {step}
              </p>
            )}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={apply.isPending}>
              {t('deployFixes.capability.cancel')}
            </AlertDialogCancel>
            <Button
              disabled={!acknowledged || apply.isPending}
              onClick={() => apply.mutate()}
            >
              {apply.isPending && (
                <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
              )}
              {actionLabel}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {verificationDialog}
    </div>
  )
}
