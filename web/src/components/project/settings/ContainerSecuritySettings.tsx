// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { ContainerCapabilityOption } from '@/api/client'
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
import { ErrorAlert } from '@/components/utils/ErrorAlert'
import { SettingsSection } from '@/components/ui/settings-section'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import {
  useContainerSecurity,
  withCapabilities,
} from '@/hooks/useContainerSecurity'
import { useI18n } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import { ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

export const CONTAINER_SECURITY_SECTION_ID = 'container-security'

/**
 * The project's container security section. Keyed by project, so a
 * capability chosen and acknowledged for one project never carries over to
 * the next one this stays mounted for.
 */
export function ContainerSecuritySettings({
  projectId,
}: {
  projectId: number
}) {
  return <ProjectContainerSecurity key={projectId} projectId={projectId} />
}

function ProjectContainerSecurity({ projectId }: { projectId: number }) {
  const { t } = useI18n()
  const { query, save, handleSensitiveActionError, verificationDialog } =
    useContainerSecurity(projectId)
  const [pending, setPending] = useState<ContainerCapabilityOption | null>(null)
  const [acknowledged, setAcknowledged] = useState(false)
  /** Raw error why allowing `pending` failed; formatted at render time. */
  const [confirmError, setConfirmError] = useState<unknown>(null)
  const data = query.data
  const allowed = data?.allowed_capabilities ?? []

  const closeConfirmation = () => {
    setPending(null)
    setAcknowledged(false)
    setConfirmError(null)
  }

  const change = (option: ContainerCapabilityOption, allow: boolean) => {
    if (!data) return
    const next = allow
      ? withCapabilities(allowed, [option.id])
      : allowed.filter((capability) => capability !== option.id)
    setConfirmError(null)
    const run = () =>
      save.mutate(
        { allowed: next, expected: allowed, acknowledgeRisks: allow },
        {
          onSuccess: () => {
            closeConfirmation()
            toast.success(
              allow
                ? t('containerSecurity.toast.allowed', {
                    capability: option.id,
                  })
                : t('containerSecurity.toast.removed', {
                    capability: option.id,
                  })
            )
          },
          onError: (error) => {
            if (handleSensitiveActionError(error, run)) return
            // Allowing keeps the confirmation, and its acknowledgement, open
            // to retry; removing has no confirmation to keep.
            if (allow) setConfirmError(error)
            else
              toast.error(t('containerSecurity.toast.saveFailed'), {
                description: problemDetail(
                  error,
                  t('containerSecurity.tryAgain')
                ),
              })
          },
        }
      )
    run()
  }

  return (
    <SettingsSection
      id={CONTAINER_SECURITY_SECTION_ID}
      title={t('containerSecurity.title')}
      description={t('containerSecurity.description')}
      icon={ShieldCheck}
    >
      {query.isPending && (
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-4 w-64" />
        </div>
      )}
      {query.isError && (
        <ErrorAlert
          title={t('containerSecurity.loadErrorTitle')}
          description={problemDetail(
            query.error,
            t('containerSecurity.tryAgain')
          )}
          retry={() => void query.refetch()}
        />
      )}
      {data && (
        <div className="space-y-4">
          {!data.can_edit && (
            <p className="text-sm text-muted-foreground" role="note">
              {data.edit_requirement}
            </p>
          )}
          <div className="divide-y rounded-lg border">
            {data.options.map((option) => {
              const on = allowed.includes(option.id)
              return (
                <div key={option.id} className="flex items-start gap-3 p-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <label
                      htmlFor={`container-capability-${option.id}`}
                      className="text-sm font-medium [overflow-wrap:anywhere]"
                    >
                      {option.label}
                    </label>
                    <p className="text-xs text-muted-foreground">
                      {option.description}
                    </p>
                  </div>
                  <Switch
                    id={`container-capability-${option.id}`}
                    checked={on}
                    disabled={!data.can_edit || save.isPending}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setAcknowledged(false)
                        setConfirmError(null)
                        setPending(option)
                      } else {
                        change(option, false)
                      }
                    }}
                  />
                </div>
              )
            })}
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">
              {t('containerSecurity.alwaysEnforced')}
            </p>
            <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
              {data.always_enforced.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <AlertDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open && !save.isPending) closeConfirmation()
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('containerSecurity.confirm.title', {
                capability: pending?.id ?? '',
              })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pending?.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3 text-sm">
            <p>
              <span className="font-medium">
                {t('containerSecurity.confirm.tradeOffPrefix')}
              </span>
              {pending?.trade_off}
            </p>
            <p className="text-muted-foreground">
              {t('containerSecurity.confirm.hardeningHintPrefix')}
              <code>setcap -r &lt;binary&gt;</code>
              {t('containerSecurity.confirm.hardeningHintSuffix')}
            </p>
            <div className="flex items-start gap-2">
              <Checkbox
                id="acknowledge-container-capability"
                checked={acknowledged}
                onCheckedChange={(value) => setAcknowledged(value === true)}
                disabled={save.isPending}
              />
              <label htmlFor="acknowledge-container-capability">
                {t('containerSecurity.confirm.acknowledge')}
              </label>
            </div>
            {confirmError !== null && (
              <p className="text-sm text-destructive" role="alert">
                {t('containerSecurity.confirm.error', {
                  capability: pending?.id ?? '',
                  detail: problemDetail(
                    confirmError,
                    t('containerSecurity.tryAgain')
                  ),
                })}
              </p>
            )}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={save.isPending}>
              {t('containerSecurity.confirm.keepDropped')}
            </AlertDialogCancel>
            <Button
              disabled={!acknowledged || save.isPending}
              onClick={() => {
                if (pending) change(pending, true)
              }}
            >
              {save.isPending
                ? t('containerSecurity.confirm.saving')
                : t('containerSecurity.confirm.allowButton', {
                    capability: pending?.id ?? '',
                  })}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {verificationDialog}
    </SettingsSection>
  )
}
