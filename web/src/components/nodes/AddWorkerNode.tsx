// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  clusterNetworkGetOptions,
  clusterNetworkUpdateMutation,
} from '@/api/client/@tanstack/react-query.gen'
import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Key,
  Loader2,
  ShieldCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  adminListNodesOptions,
  mintEnrollmentTokenMutation,
  wireguardMeshEnableMutation,
  wireguardMeshStatusGetOptions,
} from '@/api/client/@tanstack/react-query.gen'
import type { WireguardMeshStatusResponse } from '@/api/client/types.gen'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Skeleton } from '@/components/ui/skeleton'
import { TimeAgo } from '@/components/utils/TimeAgo'
import { QueryErrorAlert } from '@/components/nodes/mesh-ui'
import { ClusterNetworkForm } from '@/components/settings/ClusterNetworkCard'
import { ReadFailure } from '@/components/ui/read-failure'
import { useClusterNetwork } from '@/hooks/useClusterNetwork'
import { type ClusterNetworkStatus } from '@/lib/cluster-network'
import { isForbiddenRead } from '@/lib/read-failure'
import { useWireguardMesh } from '@/components/nodes/WorkerJoinGuide'
import { MeshCaRotationRequired } from '@/components/nodes/RotateClusterCaDialog'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { useI18n, type TranslationKey } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import { cn } from '@/lib/utils'
import {
  formatJoinIngressUnavailable,
  type JoinIngressChoice,
  joinIngressFlag,
} from '@/lib/worker-ingress'
import { type WorkerOs, workerJoinScript } from '@/lib/worker-join-script'
import { usePlaneRelease } from '@/hooks/usePlaneRelease'
import {
  ForceJoinOption,
  WorkerJoinScript,
  WorkerOsChoice,
} from '@/components/nodes/WorkerJoinScript'
import {
  controlPlaneMeshPort,
  formatOutboundPeerReach,
  joinUrl,
  offersOutboundJoin,
} from '@/lib/wireguard-mesh'

/** A join command's token registers one worker and lasts an hour. */
const ENROLLMENT_TOKEN_TTL_SECS = 3600
/** How often the node list is read while a worker is expected. */
const WAITING_POLL_MS = 5_000

/**
 * The quickest way to add a worker: turn on the private network, then run
 * one command on the new machine. The worker dials this server (ADR 055), so
 * it needs no public IP and no open port. Every other way to add a node is
 * under `otherWays`.
 */
export function AddWorkerNode({ otherWays }: { otherWays: ReactNode }) {
  const { t } = useI18n()
  const {
    data: mesh,
    isLoading,
    error,
    refetch,
    isFetching,
  } = useWireguardMesh()
  const network = useClusterNetwork()
  const { url } = joinUrl(mesh, window.location.origin)
  // A server that predates the confirmation, or a pool this role cannot
  // read, does not hold the steps back.
  const poolConfirmed =
    network.error || !network.data
      ? !network.isLoading
      : (network.data.pool_confirmed ?? true)
  const meshReady = mesh?.state === 'ready'

  return (
    <div className="space-y-4 rounded-lg border bg-muted/30 p-4">
      <div>
        <p className="text-sm font-medium">{t('nodesJoin.addWorker.title')}</p>
        <p className="text-sm text-muted-foreground">
          {t('nodesJoin.addWorker.subtitle')}
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : error || !mesh ? (
        <QueryErrorAlert
          title={t('nodesJoin.addWorker.meshLoadErrorTitle')}
          error={error}
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      ) : (
        <ol className="space-y-3">
          <WizardStep
            number={1}
            done={poolConfirmed}
            title={t('nodesJoin.addWorker.step1Title')}
          >
            <PoolStep
              status={network.data}
              isLoading={network.isLoading}
              error={network.error}
              onRetry={() => void network.refetch()}
              retrying={network.isFetching}
            />
          </WizardStep>
          <WizardStep
            number={2}
            done={meshReady}
            disabled={!poolConfirmed}
            title={t('nodesJoin.addWorker.step2Title')}
          >
            {poolConfirmed && <PrivateNetworkStep mesh={mesh} />}
          </WizardStep>
          <WizardStep
            number={3}
            done={false}
            disabled={!poolConfirmed || !meshReady}
            title={t('nodesJoin.addWorker.step3Title')}
          >
            {poolConfirmed &&
              meshReady &&
              (offersOutboundJoin(mesh, url) ? (
                <>
                  <JoinCommandStep url={url} />
                  <OutboundPeerNote mesh={mesh} />
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t('nodesJoin.addWorker.notReachable')}
                </p>
              ))}
          </WizardStep>
        </ol>
      )}

      <Collapsible>
        <CollapsibleTrigger className="group inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" />
          {t('nodesJoin.addWorker.otherWays')}
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-3">{otherWays}</CollapsibleContent>
      </Collapsible>
    </div>
  )
}

/**
 * A worker joined this way publishes no endpoint, so it reaches other workers
 * only through the mesh hub (ADR 048 D4). Say so before a second one joins.
 */
function OutboundPeerNote({ mesh }: { mesh: WireguardMeshStatusResponse }) {
  const { t } = useI18n()
  const peers = formatOutboundPeerReach(mesh.hub, t)
  return (
    <p className="mt-2 text-xs text-muted-foreground">
      {'via' in peers ? (
        t('nodesJoin.addWorker.outboundPeer.via', { via: peers.via })
      ) : (
        <>
          {t('nodesJoin.addWorker.outboundPeer.needsHubBefore')}
          <strong>
            {t('nodesJoin.addWorker.outboundPeer.needsHubLocation')}
          </strong>
          {t('nodesJoin.addWorker.outboundPeer.needsHubAfter')}
        </>
      )}
    </p>
  )
}

function WizardStep({
  number,
  title,
  done,
  disabled = false,
  children,
}: {
  number: number
  title: string
  done: boolean
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <li
      className={cn(
        'flex gap-3 rounded-md border bg-background p-3',
        disabled && 'opacity-60'
      )}
    >
      <span
        className={cn(
          'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium',
          done && 'border-green-600 bg-green-600 text-white'
        )}
      >
        {done ? <CheckCircle2 className="h-4 w-4" /> : number}
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm font-medium">{title}</p>
        {children}
      </div>
    </li>
  )
}

/**
 * The pool every node's containers take addresses from (ADR 056). It is
 * confirmed once, before the first node: after a node uses it, it can no
 * longer change in place. Saving it, changed or not, is the confirmation.
 */
function PoolStep({
  status,
  isLoading,
  error,
  onRetry,
  retrying,
}: {
  status: ClusterNetworkStatus | undefined
  isLoading: boolean
  error: unknown
  onRetry: () => void
  retrying: boolean
}) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  const confirm = useMutation({
    ...clusterNetworkUpdateMutation(),
    onSuccess: (answer) => {
      queryClient.setQueryData(
        clusterNetworkGetOptions().queryKey,
        answer.status
      )
    },
    onError: (failure, variables) => {
      if (handleSensitiveActionError(failure, () => confirm.mutate(variables)))
        return
      toast.error(t('nodesJoin.addWorker.pool.confirmErrorTitle'), {
        description: problemDetail(failure, t('nodesJoin.common.tryAgain')),
      })
    },
  })

  if (isLoading) return <Skeleton className="h-10 w-full" />
  if (error || !status) {
    return (
      <ReadFailure
        resource={t('nodesJoin.addWorker.pool.resource')}
        error={error}
        onRetry={isForbiddenRead(error) ? undefined : onRetry}
        retrying={retrying}
      />
    )
  }

  const range = <code className="font-mono">{status.compute_pool_cidr}</code>
  const perNode = t('nodesJoin.addWorker.pool.perNode', {
    prefix: status.subnet_prefix_len,
  })

  if (editing) {
    return (
      <div className="space-y-2">
        <ClusterNetworkForm status={status} onSaved={() => setEditing(false)} />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setEditing(false)}
        >
          {t('common.cancel')}
        </Button>
      </div>
    )
  }

  if (status.pool_confirmed ?? true) {
    return (
      <p className="text-sm text-muted-foreground">
        {t('nodesJoin.addWorker.pool.confirmedBefore')}
        {range}
        {t('nodesJoin.addWorker.pool.confirmedAfter', { perNode })}
        {status.can_change ? (
          <button
            type="button"
            className="font-medium underline"
            onClick={() => setEditing(true)}
          >
            {t('nodesJoin.addWorker.pool.change')}
          </button>
        ) : (
          t('nodesJoin.addWorker.pool.cannotChange')
        )}
      </p>
    )
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        {t('nodesJoin.addWorker.pool.unconfirmedBefore')}
        {range}
        {t('nodesJoin.addWorker.pool.unconfirmedAfter', { perNode })}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={confirm.isPending}
          onClick={() =>
            confirm.mutate({
              body: {
                compute_pool_cidr: status.compute_pool_cidr,
                subnet_prefix_len: status.subnet_prefix_len,
              },
            })
          }
        >
          {confirm.isPending && (
            <Loader2 className="mr-1 h-4 w-4 animate-spin" />
          )}
          {t('nodesJoin.addWorker.pool.useCidr', {
            cidr: status.compute_pool_cidr,
          })}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={confirm.isPending}
          onClick={() => setEditing(true)}
        >
          {t('nodesJoin.addWorker.pool.chooseAnother')}
        </Button>
      </div>
      {verificationDialog}
    </div>
  )
}

function PrivateNetworkStep({ mesh }: { mesh: WireguardMeshStatusResponse }) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  const enable = useMutation({
    ...wireguardMeshEnableMutation(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: wireguardMeshStatusGetOptions().queryKey,
      })
    },
    onError: (error, variables) => {
      if (handleSensitiveActionError(error, () => enable.mutate(variables)))
        return
      toast.error(t('nodesJoin.addWorker.privateNetwork.enableErrorTitle'), {
        description: problemDetail(error, t('nodesJoin.common.tryAgain')),
      })
    },
  })

  if (mesh.state === 'ready') {
    return (
      <p className="text-sm text-muted-foreground">
        {t('nodesJoin.addWorker.privateNetwork.readyPrefix', {
          address:
            mesh.control_plane?.address ??
            t('nodesJoin.addWorker.privateNetwork.onMeshFallback'),
        })}
        {mesh.cidr &&
          t('nodesJoin.addWorker.privateNetwork.readyCidr', {
            cidr: mesh.cidr,
          })}
        {t('nodesJoin.addWorker.privateNetwork.readyPortBefore')}
        <code>{controlPlaneMeshPort(mesh)}</code>
        {t('nodesJoin.addWorker.privateNetwork.readyPortAfter')}
      </p>
    )
  }

  if (mesh.state === 'starting' || enable.isPending) {
    // A setup that cannot finish (no `nft`, missing permissions) stays
    // `starting`; the reason says what to fix, so show it instead of a spinner.
    if (mesh.reason && !enable.isPending) {
      return (
        <Alert className="border-amber-500/30 bg-amber-500/5">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <AlertTitle className="text-amber-700 dark:text-amber-400">
            {t('nodesJoin.addWorker.privateNetwork.notUpTitle')}
          </AlertTitle>
          <AlertDescription className="text-amber-700 dark:text-amber-300">
            {mesh.reason}
          </AlertDescription>
        </Alert>
      )
    }
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        {t('nodesJoin.addWorker.privateNetwork.starting')}
      </p>
    )
  }

  if (mesh.ca_rotation_required) {
    return <MeshCaRotationRequired mesh={mesh} />
  }

  if (mesh.enable_blocker) {
    return (
      <Alert className="border-amber-500/30 bg-amber-500/5">
        <AlertTriangle className="h-4 w-4 text-amber-500" />
        <AlertTitle className="text-amber-700 dark:text-amber-400">
          {t('nodesJoin.addWorker.privateNetwork.blockedTitle')}
        </AlertTitle>
        <AlertDescription className="text-amber-700 dark:text-amber-300">
          {mesh.enable_blocker}
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        {t('nodesJoin.addWorker.privateNetwork.enableDescBefore')}
        <code className="font-mono">{mesh.pool_cidr}</code>
        {t('nodesJoin.addWorker.privateNetwork.enableDescMiddle')}
        <code>{mesh.listen_port}</code>
        {t('nodesJoin.addWorker.privateNetwork.enableDescAfter')}
      </p>
      <Button
        size="sm"
        onClick={() => enable.mutate({ body: {} })}
        disabled={!mesh.can_enable}
      >
        <ShieldCheck className="mr-1 h-4 w-4" />
        {t('nodesJoin.addWorker.privateNetwork.turnOn')}
      </Button>
      {verificationDialog}
    </div>
  )
}

function JoinCommandStep({ url }: { url: string }) {
  const { t } = useI18n()
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  // The nodes present when the command was created; a new one is the worker.
  const [knownNodes, setKnownNodes] = useState<Set<number> | null>(null)
  const mint = useMutation({
    ...mintEnrollmentTokenMutation(),
    onError: (error, variables) => {
      if (handleSensitiveActionError(error, () => mint.mutate(variables)))
        return
      toast.error(t('nodesJoin.addWorker.joinCommand.createErrorTitle'), {
        description: problemDetail(error, t('nodesJoin.common.tryAgain')),
      })
    },
  })
  const waiting = !!mint.data
  const { data: nodeList } = useQuery({
    ...adminListNodesOptions(),
    refetchInterval: waiting ? WAITING_POLL_MS : false,
  })
  const joined = waiting
    ? (nodeList?.nodes ?? []).filter(
        (node) => knownNodes && !knownNodes.has(node.id)
      )
    : []
  const [created, setCreated] = useState(0)
  const [ingress, setIngress] = useState<JoinIngressChoice>('delegated')
  const [force, setForce] = useState(false)
  const [os, setOs] = useState<WorkerOs>('linux')
  // The install step takes the release this server runs (the newest nightly
  // for a build between releases); a worker on an older version may not
  // speak its protocol.
  const release = usePlaneRelease()
  const selectOs = (next: WorkerOs) => {
    setOs(next)
    // A Mac cannot take every ingress choice: fall back to the default one.
    if (formatJoinIngressUnavailable(next, ingress, t)) setIngress('delegated')
  }
  const choices = (
    <>
      <WorkerOsChoice value={os} onChange={selectOs} />
      <IngressQuestion value={ingress} onChange={setIngress} os={os} />
      <ForceJoinOption checked={force} onChange={setForce} />
    </>
  )

  const create = ({ another }: { another: boolean }) => {
    setKnownNodes(new Set((nodeList?.nodes ?? []).map((n) => n.id)))
    setCreated((n) => n + 1)
    // Another command is for another machine: moving one is not a standing
    // choice. The first command keeps what was ticked before creating it.
    if (another) setForce(false)
    mint.mutate({ body: { max_uses: 1, ttl_secs: ENROLLMENT_TOKEN_TTL_SECS } })
  }

  if (!mint.data) {
    return (
      <div className="space-y-3">
        {choices}
        <p className="text-sm text-muted-foreground">
          {t('nodesJoin.addWorker.joinCommand.description')}
        </p>
        <Button
          size="sm"
          onClick={() => create({ another: false })}
          disabled={mint.isPending}
        >
          {mint.isPending ? (
            <Loader2 className="mr-1 h-4 w-4 animate-spin" />
          ) : (
            <Key className="mr-1 h-4 w-4" />
          )}
          {t('nodesJoin.addWorker.joinCommand.createButton')}
        </Button>
        {verificationDialog}
      </div>
    )
  }

  const script = workerJoinScript({
    url,
    token: mint.data.token,
    install: release.install,
    joinFlags: joinIngressFlag(ingress),
    force,
    os,
  })

  return (
    <div className="space-y-3" key={created}>
      {choices}
      <WorkerJoinScript
        command={script.command}
        install={script.install}
        pending={release.pending}
        os={os}
      />
      <p className="text-xs text-muted-foreground">
        {t('nodesJoin.addWorker.joinCommand.expiresBefore')}
        <TimeAgo date={mint.data.expires_at} />
        {t('nodesJoin.addWorker.joinCommand.expiresAfter')}
        <button
          type="button"
          className="font-medium underline"
          onClick={() => create({ another: true })}
          disabled={mint.isPending}
        >
          {t('nodesJoin.addWorker.joinCommand.createAnother')}
        </button>
      </p>
      {joined.length > 0 ? (
        <p className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400">
          <CheckCircle2 className="h-4 w-4" />
          {t('nodesJoin.addWorker.joinCommand.joined', {
            names: joined.map((node) => node.name).join(', '),
          })}
        </p>
      ) : (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('nodesJoin.addWorker.joinCommand.waiting')}
        </p>
      )}
      {verificationDialog}
    </div>
  )
}

const INGRESS_CHOICES: {
  value: JoinIngressChoice
  labelKey: TranslationKey
  descriptionKey: TranslationKey
}[] = [
  {
    value: 'delegated',
    labelKey: 'nodesJoin.addWorker.ingress.delegatedLabel',
    descriptionKey: 'nodesJoin.addWorker.ingress.delegatedDescription',
  },
  {
    value: 'fixed',
    labelKey: 'nodesJoin.addWorker.ingress.fixedLabel',
    descriptionKey: 'nodesJoin.addWorker.ingress.fixedDescription',
  },
  {
    value: 'private',
    labelKey: 'nodesJoin.addWorker.ingress.privateLabel',
    descriptionKey: 'nodesJoin.addWorker.ingress.privateDescription',
  },
  {
    value: 'off',
    labelKey: 'nodesJoin.addWorker.ingress.offLabel',
    descriptionKey: 'nodesJoin.addWorker.ingress.offDescription',
  },
]

/** Asked before the join command: only the worker can open its ports, so
 * the answer travels as `webcasa join --ingress` (ADR 058 D7). */
function IngressQuestion({
  value,
  onChange,
  os,
}: {
  value: JoinIngressChoice
  onChange: (value: JoinIngressChoice) => void
  os: WorkerOs
}) {
  const { t } = useI18n()
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">
        {t('nodesJoin.addWorker.ingress.legend')}
      </legend>
      <RadioGroup
        value={value}
        onValueChange={(next) => onChange(next as JoinIngressChoice)}
        className="gap-2"
      >
        {INGRESS_CHOICES.map((choice) => {
          const unavailable = formatJoinIngressUnavailable(os, choice.value, t)
          return (
            <div key={choice.value} className="flex items-start gap-2">
              <RadioGroupItem
                id={`join-ingress-${choice.value}`}
                value={choice.value}
                disabled={unavailable !== null}
                className="mt-0.5"
              />
              <Label
                htmlFor={`join-ingress-${choice.value}`}
                className="grid gap-0.5 font-normal"
              >
                <span
                  className={
                    unavailable ? 'text-sm text-muted-foreground' : 'text-sm'
                  }
                >
                  {t(choice.labelKey)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {unavailable ?? t(choice.descriptionKey)}
                </span>
              </Label>
            </div>
          )
        })}
      </RadioGroup>
      <p className="text-xs text-muted-foreground">
        {t('nodesJoin.addWorker.ingress.changeLaterBefore')}
        <code>webcasa agent ingress</code>
        {t('nodesJoin.addWorker.ingress.changeLaterAfter')}
      </p>
    </fieldset>
  )
}
