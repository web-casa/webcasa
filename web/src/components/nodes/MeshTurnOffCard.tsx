// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2, PowerOff } from 'lucide-react'
import { toast } from 'sonner'
import {
  adminListNodesOptions,
  wireguardMeshDisableMutation,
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
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { useI18n } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import { formatMeshTurnOff } from '@/lib/wireguard-mesh'

/**
 * Turn the WireGuard mesh off. Shown whenever the mesh state is known; the
 * server refuses while anything depends on the mesh, and that reason is shown
 * next to the disabled button instead of being discovered on click.
 */
export function MeshTurnOffCard({
  mesh,
}: {
  mesh: WireguardMeshStatusResponse | undefined
}) {
  const { t } = useI18n()
  const tRef = useRef(t)
  useEffect(() => {
    tRef.current = t
  }, [t])
  const queryClient = useQueryClient()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  const disable = useMutation({
    ...wireguardMeshDisableMutation(),
    onSuccess: async (status) => {
      const translate = tRef.current
      // A status read already in flight would land after this and show the
      // mesh as still on, so cancel it before writing the new state.
      const statusKey = wireguardMeshStatusGetOptions().queryKey
      await queryClient.cancelQueries({ queryKey: statusKey })
      queryClient.setQueryData(statusKey, status)
      toast.success(translate('nodesMesh.turnOff.toastSuccessTitle'), {
        description: translate('nodesMesh.turnOff.toastSuccessDescription'),
      })
      await queryClient.invalidateQueries({
        queryKey: adminListNodesOptions().queryKey,
      })
    },
    onError: (error, variables) => {
      if (handleSensitiveActionError(error, () => disable.mutate(variables)))
        return
      const translate = tRef.current
      toast.error(translate('nodesMesh.turnOff.toastErrorTitle'), {
        description: problemDetail(
          error,
          translate('nodesMesh.common.checkPermissions')
        ),
      })
    },
  })

  const state = mesh ? formatMeshTurnOff(mesh, t) : undefined

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PowerOff className="h-5 w-5" />
          {t('nodesMesh.turnOff.title')}
        </CardTitle>
        <CardDescription>{t('nodesMesh.turnOff.description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {state?.kind === 'off' ? (
          <p className="text-muted-foreground">
            {t('nodesMesh.turnOff.alreadyOff')}
          </p>
        ) : (
          <>
            {state?.kind === 'blocked' && (
              <p className="text-muted-foreground">{state.reason}</p>
            )}
            <Button
              variant="outline"
              onClick={() => setConfirmOpen(true)}
              disabled={state?.kind !== 'available' || disable.isPending}
            >
              {disable.isPending ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <PowerOff className="mr-1 h-4 w-4" />
              )}
              {t('nodesMesh.turnOff.action')}
            </Button>
          </>
        )}
      </CardContent>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('nodesMesh.turnOff.confirmTitle')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('nodesMesh.turnOff.confirmDescription')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={() => disable.mutate({})}>
              {t('nodesMesh.turnOff.action')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {verificationDialog}
    </Card>
  )
}
