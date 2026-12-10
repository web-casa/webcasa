// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2, Waypoints } from 'lucide-react'
import { toast } from 'sonner'
import {
  wireguardMeshHubSetMutation,
  wireguardMeshStatusGetOptions,
} from '@/api/client/@tanstack/react-query.gen'
import type { WireguardMeshStatusResponse } from '@/api/client/types.gen'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  QueryErrorAlert,
  TONE_CLASSES,
  WithCode,
} from '@/components/nodes/mesh-ui'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { useI18n } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import {
  formatHubCandidates,
  formatMeshLinkLabel,
  hubOptionValue,
  hubTargetFromOption,
  linksNeedingAttention,
} from '@/lib/wireguard-mesh'

/**
 * The mesh hub (ADR 048 D4): a member that relays between members that
 * cannot reach each other, such as two nodes behind NAT. Shown whenever the
 * mesh exists, so the pairs that cannot connect are visible with their fix.
 */
export function MeshHubCard({
  mesh,
  isLoading,
  error,
  onRetry,
  retrying,
}: {
  mesh: WireguardMeshStatusResponse | undefined
  isLoading: boolean
  error: unknown
  onRetry: () => void
  retrying?: boolean
}) {
  const { t } = useI18n()
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Waypoints className="h-5 w-5" />
          {t('nodesMesh.hub.title')}
        </CardTitle>
        <CardDescription>{t('nodesMesh.hub.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-9 w-72" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : error || !mesh ? (
          <QueryErrorAlert
            title={t('nodesMesh.hub.readError')}
            error={error}
            onRetry={onRetry}
            retrying={retrying}
          />
        ) : mesh.state === 'ready' ? (
          // Keyed by the saved hub so the choice follows a change made
          // elsewhere (the CLI, another admin) instead of keeping a stale one.
          <HubSettings key={hubOptionValue(mesh.hub?.target)} mesh={mesh} />
        ) : (
          <p className="text-sm text-muted-foreground">
            {mesh.state === 'starting'
              ? t('nodesMesh.hub.startingHint')
              : t('nodesMesh.hub.offHint')}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

function HubSettings({ mesh }: { mesh: WireguardMeshStatusResponse }) {
  const { t, tPlural } = useI18n()
  const tRef = useRef(t)
  useEffect(() => {
    tRef.current = t
  }, [t])
  const queryClient = useQueryClient()
  const current = hubOptionValue(mesh.hub?.target)
  const [choice, setChoice] = useState(current)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  const setHub = useMutation({
    ...wireguardMeshHubSetMutation(),
    onSuccess: (status) => {
      const translate = tRef.current
      queryClient.setQueryData(wireguardMeshStatusGetOptions().queryKey, status)
      setChoice(hubOptionValue(status.hub?.target))
      toast.success(
        status.hub
          ? translate('nodesMesh.hub.toastSetTitle', { name: status.hub.name })
          : translate('nodesMesh.hub.toastRemovedTitle'),
        {
          description: status.hub
            ? translate('nodesMesh.hub.toastSetDescription')
            : translate('nodesMesh.hub.toastRemovedDescription'),
        }
      )
    },
    onError: (error, variables) => {
      if (handleSensitiveActionError(error, () => setHub.mutate(variables)))
        return
      const translate = tRef.current
      toast.error(translate('nodesMesh.hub.toastErrorTitle'), {
        description: problemDetail(
          error,
          translate('nodesMesh.common.checkPermissions')
        ),
      })
    },
  })

  const candidates = formatHubCandidates(mesh, t)
  const chosenLabel =
    candidates.find((option) => option.value === choice)?.label ??
    t('nodesMesh.hub.noHubLower')
  const links = linksNeedingAttention(mesh.links)
  const unreachable = mesh.links.filter((link) => link.state === 'unreachable')

  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={choice} onValueChange={setChoice}>
          <SelectTrigger className="w-60" aria-label={t('nodesMesh.hub.title')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">{t('nodesMesh.hub.noHub')}</SelectItem>
            {candidates.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          onClick={() => setConfirmOpen(true)}
          disabled={choice === current || setHub.isPending}
        >
          {setHub.isPending && (
            <Loader2 className="mr-1 h-4 w-4 animate-spin" />
          )}
          {t('common.save')}
        </Button>
        {!mesh.hub && unreachable.length > 0 && (
          <span className="text-muted-foreground">
            {tPlural(
              unreachable.length,
              'nodesMesh.hub.unreachableOne',
              'nodesMesh.hub.unreachableOther',
              { count: unreachable.length }
            )}
          </span>
        )}
      </div>

      {mesh.links.length === 0 ? (
        <p className="rounded-md border border-dashed p-3 text-muted-foreground">
          {t('nodesMesh.hub.noOtherMembers')}
        </p>
      ) : links.length === 0 ? (
        <p className="text-muted-foreground">
          {tPlural(
            mesh.links.length,
            'nodesMesh.hub.allDirectOne',
            'nodesMesh.hub.allDirectOther',
            { count: mesh.links.length }
          )}
        </p>
      ) : (
        <ul className="divide-y rounded-md border">
          {links.map((link) => {
            const { label, tone } = formatMeshLinkLabel(link.state, t)
            return (
              <li key={`${link.a}-${link.b}`} className="space-y-1 p-3">
                <div className="flex items-center gap-2">
                  <span className="font-medium">
                    {link.a} ↔ {link.b}
                  </span>
                  <Badge variant="outline" className={TONE_CLASSES[tone]}>
                    {label}
                  </Badge>
                </div>
                {link.detail && (
                  <p className="text-xs text-muted-foreground">
                    <WithCode text={link.detail} />
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {choice === 'none'
                ? t('nodesMesh.hub.confirmRemoveTitle')
                : t('nodesMesh.hub.confirmSetTitle', { name: chosenLabel })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {choice === 'none'
                ? t('nodesMesh.hub.confirmRemoveDescription')
                : t('nodesMesh.hub.confirmSetDescription', {
                    name: chosenLabel,
                  })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                setHub.mutate({ body: { hub: hubTargetFromOption(choice) } })
              }
            >
              {choice === 'none'
                ? t('nodesMesh.hub.removeAction')
                : t('nodesMesh.hub.setAction')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {verificationDialog}
    </div>
  )
}
