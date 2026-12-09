// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  getComposePlacementOptions,
  getComposePlacementQueryKey,
  moveComposeStackMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  ComposePlacementResponse,
  NodeInfoResponse,
  SshServerView,
} from '@/api/client/types.gen'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n, type TranslateFn } from '@/i18n'
import {
  composeHomeOffline,
  composeHomeSummary,
  composeMoveCandidates,
  composeMoveSourceActive,
  composeMoveSshCandidates,
  composeMoveTargetLosesData,
  composePlacementHasPendingMove,
  composeRunningTarget,
  composeTargetKey,
  type ComposeTargetSelection,
} from '@/lib/compose-placement'
import { cn } from '@/lib/utils'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, HardDrive, MoveRight, Server } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

interface ComposePlacementPanelProps {
  projectId: number
  environmentId: number
  /** Nodes a stack can move to (active nodes, including the control plane). */
  nodes: NodeInfoResponse[]
  /** Whether `nodes` has loaded; moving waits for it. */
  nodesLoaded: boolean
  /** Why the node list could not be loaded, if it could not. */
  nodesError?: Error | null
  /** Load the node list again after it failed. */
  onRetryNodes: () => void
  /** Verified deployable agentless SSH servers a stack can move to. */
  sshServers?: SshServerView[]
  /** Whether the SSH server list has settled (loaded or errored). */
  sshServersLoaded?: boolean
}

/**
 * Where this environment's Compose stack lives, and the only way to change
 * it. A stack stays on the host its first deployment ran on because its
 * volumes are there; moving it starts it empty on the new host.
 */
export function ComposePlacementPanel({
  projectId,
  environmentId,
  nodes,
  nodesLoaded,
  nodesError,
  onRetryNodes,
  sshServers = [],
  sshServersLoaded = true,
}: ComposePlacementPanelProps) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [moveOpen, setMoveOpen] = useState(false)
  const placementQuery = useQuery({
    ...getComposePlacementOptions({
      path: { project_id: projectId, environment_id: environmentId },
    }),
  })

  if (placementQuery.isPending) {
    return <Skeleton className="h-20 w-full" />
  }
  if (placementQuery.isError) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        <AlertTitle>{t('projectComposePlacement.loadErrorTitle')}</AlertTitle>
        <AlertDescription>{placementQuery.error.toString()}</AlertDescription>
      </Alert>
    )
  }

  const placement = placementQuery.data
  const summary = composeHomeSummary(placement, t)
  const homeOffline = composeHomeOffline(placement)
  const movePending = composePlacementHasPendingMove(placement)
  const targetsReady = nodesLoaded && sshServersLoaded

  return (
    <div className="space-y-2 rounded-lg border p-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-2">
          <HardDrive
            className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-sm font-medium">{summary.title}</p>
            <p className="text-xs text-muted-foreground">{summary.detail}</p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!targetsReady}
          onClick={() => setMoveOpen(true)}
        >
          <MoveRight className="h-4 w-4" aria-hidden="true" />
          {t('projectComposePlacement.moveButton')}
        </Button>
      </div>

      {nodesError && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>
            {t('projectComposePlacement.nodesErrorTitle')}
          </AlertTitle>
          <AlertDescription>
            <p>
              {t('projectComposePlacement.nodesErrorDesc', {
                error: nodesError.toString(),
              })}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={onRetryNodes}
            >
              {t('projectComposePlacement.tryAgain')}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {movePending && (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>
            {t('projectComposePlacement.movePendingTitle')}
          </AlertTitle>
          <AlertDescription>
            {composeMoveSourceActive(placement)
              ? t('projectComposePlacement.movePendingActiveDesc', {
                  source: placement.moving_from_node_name ?? '',
                  destination: placement.home_node_name ?? '',
                })
              : t('projectComposePlacement.movePendingOfflineDesc', {
                  source: placement.moving_from_node_name ?? '',
                  status:
                    placement.moving_from_node_status ??
                    t('projectComposePlacement.statusUnavailable'),
                  destination: placement.home_node_name ?? '',
                })}
          </AlertDescription>
        </Alert>
      )}
      {homeOffline && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>
            {t('projectComposePlacement.homeOfflineTitle', {
              host: placement.home_node_name ?? '',
              status: placement.home_node_status ?? '',
            })}
          </AlertTitle>
          <AlertDescription>
            {homeOfflineExplanation(placement, movePending, t)}
          </AlertDescription>
        </Alert>
      )}
      {placement.drift && (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>{t('projectComposePlacement.driftTitle')}</AlertTitle>
          <AlertDescription>{placement.drift}</AlertDescription>
        </Alert>
      )}

      <MoveComposeStackDialog
        open={moveOpen}
        onOpenChange={setMoveOpen}
        placement={placement}
        nodes={nodes}
        sshServers={sshServers}
        onMoved={(updated) => {
          queryClient.setQueryData(
            getComposePlacementQueryKey({
              path: { project_id: projectId, environment_id: environmentId },
            }),
            updated
          )
        }}
      />
    </div>
  )
}

/**
 * Why an unavailable home blocks deployments. During a pending move the home
 * is the destination, which holds no data yet; the volumes are still on the
 * host the move is leaving.
 */
function homeOfflineExplanation(
  placement: ComposePlacementResponse,
  movePending: boolean,
  t: TranslateFn
): string {
  if (movePending && composeMoveSourceActive(placement)) {
    return t('projectComposePlacement.homeOfflineMoveActive', {
      source: placement.moving_from_node_name ?? '',
      destination: placement.home_node_name ?? '',
    })
  }
  if (movePending) {
    return t('projectComposePlacement.homeOfflineMoveOffline', {
      source: placement.moving_from_node_name ?? '',
      status:
        placement.moving_from_node_status ??
        t('projectComposePlacement.statusUnavailable'),
      destination: placement.home_node_name ?? '',
    })
  }
  return t('projectComposePlacement.homeOfflineDefault')
}

interface MoveComposeStackDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  placement: ComposePlacementResponse
  nodes: NodeInfoResponse[]
  sshServers: SshServerView[]
  onMoved: (placement: ComposePlacementResponse) => void
}

function MoveComposeStackDialog({
  open,
  onOpenChange,
  placement,
  nodes,
  sshServers,
  onMoved,
}: MoveComposeStackDialogProps) {
  const { t } = useI18n()
  const [target, setTarget] = useState<ComposeTargetSelection | null>(null)
  const [acknowledged, setAcknowledged] = useState(false)
  const move = useMutation({
    ...moveComposeStackMutation(),
    meta: { errorTitle: t('projectComposePlacement.moveErrorTitle') },
    onSuccess: (updated) => {
      onMoved(updated)
      toast.success(
        composePlacementHasPendingMove(placement) &&
          !composePlacementHasPendingMove(updated)
          ? t('projectComposePlacement.moveCancelledToast', {
              host: updated.home_node_name ?? '',
            })
          : t('projectComposePlacement.moveScheduledToast', {
              host: updated.home_node_name ?? '',
            })
      )
      close()
    },
  })

  const nodeCandidates = composeMoveCandidates(placement, nodes)
  const sshCandidates = composeMoveSshCandidates(placement, sshServers)
  const runningTarget = composeRunningTarget(placement)
  const runningNodeName = composePlacementHasPendingMove(placement)
    ? placement.moving_from_node_name
    : placement.home_node_name
  const cancelsMove =
    composePlacementHasPendingMove(placement) &&
    target != null &&
    composeTargetKey(target) === composeTargetKey(runningTarget)
  const needsAcknowledgement =
    target != null && composeMoveTargetLosesData(placement, target)
  const canMove =
    target != null && (!needsAcknowledgement || acknowledged) && !move.isPending
  const hasAnyCandidate = nodeCandidates.length > 0 || sshCandidates.length > 0

  function close() {
    setTarget(null)
    setAcknowledged(false)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : close())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('projectComposePlacement.dialog.title')}</DialogTitle>
          <DialogDescription>
            {composeMoveDescription(placement, runningNodeName, t)}
          </DialogDescription>
        </DialogHeader>

        <div
          className="space-y-3"
          role="radiogroup"
          aria-label={t('projectComposePlacement.dialog.targetHostAria')}
        >
          {!hasAnyCandidate && (
            <p className="text-sm text-muted-foreground">
              {t('projectComposePlacement.dialog.noCandidates')}
            </p>
          )}
          {nodeCandidates.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">
                {t('projectComposePlacement.dialog.clusterNodesHeading')}
              </p>
              {nodeCandidates.map((node) => {
                const selected =
                  target?.kind === 'node' && target.id === node.id
                return (
                  <button
                    key={`node-${node.id}`}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setTarget({ kind: 'node', id: node.id })}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-lg border p-2 text-left hover:bg-muted/50',
                      selected && 'border-primary bg-muted/50'
                    )}
                  >
                    <span className="text-sm font-medium">{node.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {node.private_address}
                    </span>
                  </button>
                )
              })}
            </div>
          )}

          {sshCandidates.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">
                {t('projectComposePlacement.dialog.sshServersHeading')}
              </p>
              {sshCandidates.map((server) => {
                const selected =
                  target?.kind === 'ssh' && target.id === server.id
                return (
                  <button
                    key={`ssh-${server.id}`}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setTarget({ kind: 'ssh', id: server.id })}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-lg border p-2 text-left hover:bg-muted/50',
                      selected && 'border-primary bg-muted/50'
                    )}
                  >
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      <Server className="h-3.5 w-3.5 text-muted-foreground" />
                      {server.name}
                    </span>
                    <span className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span>{server.host}</span>
                      <Badge variant="outline" className="text-[10px]">
                        SSH
                      </Badge>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {needsAcknowledgement && (
          <div className="flex items-start gap-2 rounded-lg border border-warning/50 bg-warning/10 p-3">
            <Checkbox
              id="compose-move-acknowledge"
              checked={acknowledged}
              onCheckedChange={(checked) => setAcknowledged(checked === true)}
            />
            <Label
              htmlFor="compose-move-acknowledge"
              className="text-sm font-normal leading-snug"
            >
              {t('projectComposePlacement.dialog.acknowledgeLabel', {
                host: runningNodeName ?? '',
              })}
            </Label>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button
            type="button"
            variant={needsAcknowledgement ? 'destructive' : 'default'}
            disabled={!canMove}
            onClick={() => {
              if (!target) return
              move.mutate({
                path: {
                  project_id: placement.project_id,
                  environment_id: placement.environment_id,
                },
                body:
                  target.kind === 'ssh'
                    ? {
                        ssh_server_id: target.id,
                        acknowledge_data_loss: acknowledged,
                      }
                    : {
                        node_id: target.id,
                        acknowledge_data_loss: acknowledged,
                      },
              })
            }}
          >
            {moveButtonLabel(move.isPending, cancelsMove, t)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function composeMoveDescription(
  placement: ComposePlacementResponse,
  runningNodeName: string | null | undefined,
  t: TranslateFn
): string {
  if (!placement.pinned) {
    return t('projectComposePlacement.dialog.descUnpinned')
  }
  if (
    composePlacementHasPendingMove(placement) &&
    composeMoveSourceActive(placement)
  ) {
    return t('projectComposePlacement.dialog.descPendingActive', {
      source: runningNodeName ?? '',
      destination: placement.home_node_name ?? '',
    })
  }
  if (composePlacementHasPendingMove(placement)) {
    return t('projectComposePlacement.dialog.descPendingOffline', {
      source: runningNodeName ?? '',
      status:
        placement.moving_from_node_status ??
        t('projectComposePlacement.statusUnavailable'),
      destination: placement.home_node_name ?? '',
    })
  }
  return t('projectComposePlacement.dialog.descPinned', {
    host: placement.home_node_name ?? '',
  })
}

function moveButtonLabel(
  pending: boolean,
  cancelsMove: boolean,
  t: TranslateFn
): string {
  if (pending) {
    return cancelsMove
      ? t('projectComposePlacement.dialog.cancelling')
      : t('projectComposePlacement.dialog.moving')
  }
  return cancelsMove
    ? t('projectComposePlacement.dialog.cancelMove')
    : t('projectComposePlacement.moveButton')
}
