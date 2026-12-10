// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useRef } from 'react'
import {
  clusterNetworkGetOptions,
  clusterNetworkIdChangeMutation,
} from '@/api/client/@tanstack/react-query.gen'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { useI18n } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import {
  networkIdAction,
  networkIdChangedMessage,
  type ClusterNetworkStatus,
} from '@/lib/cluster-network'

/** The "give this cluster its own network ID" change, with its step-up. */
function useNetworkIdChange() {
  const { t } = useI18n()
  const tRef = useRef(t)
  useEffect(() => {
    tRef.current = t
  }, [t])
  const queryClient = useQueryClient()
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  const change = useMutation({
    ...clusterNetworkIdChangeMutation(),
    onSuccess: (answer) => {
      const translate = tRef.current
      queryClient.setQueryData(
        clusterNetworkGetOptions().queryKey,
        answer.status
      )
      toast.success(translate('nodesMesh.networkId.toastSuccessTitle'), {
        description: networkIdChangedMessage(answer.change, translate),
      })
    },
    onError: (failure, variables) => {
      if (handleSensitiveActionError(failure, () => change.mutate(variables)))
        return
      const translate = tRef.current
      toast.error(translate('nodesMesh.networkId.toastErrorTitle'), {
        description: problemDetail(
          failure,
          translate('nodesMesh.networkId.toastErrorFallback')
        ),
      })
    },
  })
  return { change, verificationDialog }
}

/** The button when the change is allowed, else why it is not. */
function NetworkIdChangeControl({ status }: { status: ClusterNetworkStatus }) {
  const { t } = useI18n()
  const { change, verificationDialog } = useNetworkIdChange()
  const action = networkIdAction(status)
  return (
    <>
      {action.canChange ? (
        <Button
          size="sm"
          variant="outline"
          onClick={() => change.mutate({})}
          disabled={change.isPending}
        >
          {change.isPending
            ? t('nodesMesh.networkId.assigning')
            : t('nodesMesh.networkId.assignAction')}
        </Button>
      ) : (
        <div>
          <p className="font-medium">
            {t('nodesMesh.networkId.cannotChangeHeading')}
          </p>
          <ul className="list-disc space-y-1 pl-4">
            {action.refusedBecause.map((reason) => (
              <li key={reason} className="break-words">
                {reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      {verificationDialog}
    </>
  )
}

/**
 * In the "Cross-node network unavailable" banner (ADR 062): when a node's
 * overlay is down because another VXLAN device on its host holds the
 * cluster's network ID, give the cluster its own instead of asking for a
 * shell on that host. When some node could not follow a new one, say which
 * and why in place of the button.
 */
export function NetworkIdAction({
  status,
}: {
  status: ClusterNetworkStatus | undefined
}) {
  const { tPlural } = useI18n()
  const action = networkIdAction(status)
  if (!status || !action.offered) return null
  return (
    <div className="space-y-2">
      <p>
        {tPlural(
          action.blockedNodes.length,
          'nodesMesh.networkId.blockedBannerOne',
          'nodesMesh.networkId.blockedBannerOther',
          {
            nodes: action.blockedNodes.join(', '),
            networkId: status.vxlan_network_id,
          }
        )}
      </p>
      <NetworkIdChangeControl status={status} />
    </div>
  )
}

/**
 * Settings → Worker Nodes → Cluster network (ADR 062): the VXLAN network ID
 * the cluster's overlay uses, always shown, and the way to give the cluster
 * its own when another overlay on a node's host holds it.
 */
export function ClusterNetworkIdSection({
  status,
}: {
  status: ClusterNetworkStatus
}) {
  const { t } = useI18n()
  if (status.vxlan_network_id === 0) return null
  return (
    <div className="space-y-2 border-t pt-4 text-xs text-muted-foreground">
      <p className="text-sm font-medium text-foreground">
        {t('nodesMesh.networkId.heading', {
          networkId: status.vxlan_network_id,
        })}{' '}
        <span className="font-normal text-muted-foreground">
          {t('nodesMesh.networkId.udpPort', { port: status.vxlan_port })}
        </span>
      </p>
      <p className="max-w-prose">
        {t('nodesMesh.networkId.sectionDescription')}
      </p>
      <NetworkIdChangeControl status={status} />
    </div>
  )
}
