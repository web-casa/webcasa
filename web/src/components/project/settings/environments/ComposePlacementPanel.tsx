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
        <AlertTitle>Could not load where this Compose stack runs</AlertTitle>
        <AlertDescription>{placementQuery.error.toString()}</AlertDescription>
      </Alert>
    )
  }

  const placement = placementQuery.data
  const summary = composeHomeSummary(placement)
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
          Move stack
        </Button>
      </div>

      {nodesError && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Could not load the cluster&apos;s nodes</AlertTitle>
          <AlertDescription>
            <p>
              The stack&apos;s placement is shown, but it cannot be moved until
              the node list loads: {nodesError.toString()}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={onRetryNodes}
            >
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {movePending && (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Move pending: redeploy to complete it</AlertTitle>
          <AlertDescription>
            {composeMoveSourceActive(placement)
              ? `The next deployment stops the stack on ${placement.moving_from_node_name} and starts it on ${placement.home_node_name} with empty volumes. The data on ${placement.moving_from_node_name} stays there.`
              : `${placement.moving_from_node_name} is ${placement.moving_from_node_status ?? 'unavailable'}, so the stack's running state there is unknown. The move must stop any remaining stack there before starting on ${placement.home_node_name} with empty volumes. The data on ${placement.moving_from_node_name} stays there.`}
          </AlertDescription>
        </Alert>
      )}
      {homeOffline && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>
            {placement.home_node_name} is {placement.home_node_status}
          </AlertTitle>
          <AlertDescription>
            {homeOfflineExplanation(placement, movePending)}
          </AlertDescription>
        </Alert>
      )}
      {placement.drift && (
        <Alert variant="warning">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Target settings no longer match this stack</AlertTitle>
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
  movePending: boolean
): string {
  if (movePending && composeMoveSourceActive(placement)) {
    return `The next deployment cannot start the stack there, and its volumes remain on ${placement.moving_from_node_name}. Bring ${placement.home_node_name} back online, or move the stack back to ${placement.moving_from_node_name} to cancel the move and keep its data.`
  }
  if (movePending) {
    return `The next deployment cannot start the stack there, and its volumes are on ${placement.moving_from_node_name}, which is ${placement.moving_from_node_status ?? 'unavailable'}, so its running state is unknown. Bring either host back online: ${placement.moving_from_node_name} to cancel the move and keep its data, or ${placement.home_node_name} to complete it with empty volumes.`
  }
  return 'Deployments of this stack fail until it is back, because its volumes are on it. Temps never moves a Compose stack on its own; bring the host back online, or move the stack (its data stays behind).'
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
  const [target, setTarget] = useState<ComposeTargetSelection | null>(null)
  const [acknowledged, setAcknowledged] = useState(false)
  const move = useMutation({
    ...moveComposeStackMutation(),
    meta: { errorTitle: 'Failed to move the Compose stack' },
    onSuccess: (updated) => {
      onMoved(updated)
      toast.success(
        composePlacementHasPendingMove(placement) &&
          !composePlacementHasPendingMove(updated)
          ? `Move cancelled: the stack stays on ${updated.home_node_name} with its data`
          : `Stack will move to ${updated.home_node_name} on the next deployment`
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
          <DialogTitle>Move this Compose stack</DialogTitle>
          <DialogDescription>
            {composeMoveDescription(placement, runningNodeName)}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3" role="radiogroup" aria-label="Target host">
          {!hasAnyCandidate && (
            <p className="text-sm text-muted-foreground">
              No other active node or verified SSH server can take this stack.
            </p>
          )}
          {nodeCandidates.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">
                Control plane &amp; worker nodes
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
                Agentless SSH servers (pure image Compose stacks)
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
              I understand the stack starts with empty volumes on the new host.
              Its data stays on {runningNodeName} and is not copied.
            </Label>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={close}>
            Cancel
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
            {moveButtonLabel(move.isPending, cancelsMove)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function composeMoveDescription(
  placement: ComposePlacementResponse,
  runningNodeName: string | null | undefined
): string {
  if (!placement.pinned) {
    return 'It has not run yet. Choose where its first deployment goes.'
  }
  if (
    composePlacementHasPendingMove(placement) &&
    composeMoveSourceActive(placement)
  ) {
    return `Its volumes remain on ${runningNodeName}. The next deployment starts it on ${placement.home_node_name} with empty volumes. Choose ${runningNodeName} to cancel the move and keep its data, or another host to start it there with empty volumes.`
  }
  if (composePlacementHasPendingMove(placement)) {
    return `Its volumes are on ${runningNodeName}, which is ${placement.moving_from_node_status ?? 'unavailable'}, so the move cannot be cancelled until that host is back. The next deployment starts it on ${placement.home_node_name} with empty volumes; choose another host to start it there instead.`
  }
  return `It runs on ${placement.home_node_name} and keeps its volumes there. On the next deployment Temps stops it there and starts it on the host you choose with empty volumes.`
}

function moveButtonLabel(pending: boolean, cancelsMove: boolean): string {
  if (pending) return cancelsMove ? 'Cancelling…' : 'Moving…'
  return cancelsMove ? 'Cancel move' : 'Move stack'
}
