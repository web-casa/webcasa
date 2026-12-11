// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Globe,
  Key,
  KeyRound,
  Link2,
  Loader2,
  Network,
  ShieldCheck,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  adminListNodesOptions,
  mintEnrollmentTokenMutation,
  nodePairingCancelMutation,
  nodePairingCreateMutation,
  nodePairingListOptions,
  wireguardMeshEnableMutation,
  wireguardMeshStatusGetOptions,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  NodePairingResponse,
  WireguardMeshCheck,
  WireguardMeshNodeConnection,
  WireguardMeshStatusResponse,
} from '@/api/client/types.gen'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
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
import { ScrollRegion } from '@/components/ui/scroll-region'
import { Button } from '@/components/ui/button'
import { MeshCaRotationRequired } from '@/components/nodes/RotateClusterCaDialog'
import { CopyButton } from '@/components/ui/copy-button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { Skeleton } from '@/components/ui/skeleton'
import { TimeAgo } from '@/components/utils/TimeAgo'
import { SshEnrollNode } from '@/components/nodes/SshEnrollNode'
import {
  QueryErrorAlert,
  TONE_CLASSES,
  WithCode,
} from '@/components/nodes/mesh-ui'
import { useI18n } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import { httpStatusOf } from '@/lib/http-error-status'
import {
  controlPlaneMeshPort,
  defaultInternetMethod,
  defaultJoinPath,
  formatMeshConnectionLabel,
  formatOutboundPeerReach,
  formatPairingProgress,
  joinCommand,
  joinUrl,
  joinUrlIsHttps,
  joinUrlReachableFromOutside,
  meshProblems,
  offersOutboundJoin,
  outboundJoinCommand,
  pairingAsOf,
  pairingEnded,
  pendingPairings,
  type InternetJoinMethod,
  type JoinPath,
} from '@/lib/wireguard-mesh'
import { AGENT_SERVICE_COMMAND, installCommand } from '@/lib/worker-join-script'
import { usePlaneRelease } from '@/hooks/usePlaneRelease'
import {
  WorkerInstallNote,
  WorkerJoinScript,
} from '@/components/nodes/WorkerJoinScript'

function WithoutSystemdNote() {
  const { t } = useI18n()
  return (
    <>
      {t('nodesJoin.guide.withoutSystemdBefore')}
      <code>webcasa agent</code>
      {t('nodesJoin.guide.withoutSystemdAfter')}
    </>
  )
}

/**
 * Install Web.Casa as root, pinned to the release this server runs so the worker
 * matches it (the newest nightly build for a build between releases). It
 * waits (a bounded time) for that before offering a command, and says what
 * it installs whenever that is not this server's release.
 */
function InstallCommandLine() {
  const release = usePlaneRelease()
  if (release.pending) return <Skeleton className="mt-1 h-8 w-full" />
  return (
    <>
      <CommandLine command={installCommand(release.install)} />
      {release.install.kind !== 'release' && (
        <WorkerInstallNote install={release.install} />
      )}
    </>
  )
}

/** Mesh state for the Worker Nodes page; polls faster while it comes up. */
// eslint-disable-next-line react-refresh/only-export-components -- shared mesh status hook co-located with WorkerJoinGuide
export function useWireguardMesh() {
  return useQuery({
    ...wireguardMeshStatusGetOptions(),
    refetchInterval: (query) => {
      // A refused read (a role without settings:read) is not asked again.
      const status = httpStatusOf(query.state.error)
      if (status === 401 || status === 403) return false
      return query.state.data?.state === 'starting' ? 5_000 : 30_000
    },
  })
}

function CommandLine({ command }: { command: string }) {
  return (
    <div className="mt-1 flex items-center gap-2 rounded-md bg-muted px-3 py-2 font-mono text-xs">
      <ScrollRegion className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap">
        {command}
      </ScrollRegion>
      <CopyButton minimal className="h-6 w-6 shrink-0" value={command} />
    </div>
  )
}

function Step({
  number,
  title,
  children,
}: {
  number: number
  title: string
  children: ReactNode
}) {
  return (
    <div>
      <p className="font-medium text-foreground">
        {number}. {title}
      </p>
      {children}
    </div>
  )
}

/**
 * Set when this control plane has no join token yet: the `webcasa join` steps
 * ask for one instead of showing a command with a placeholder that has no
 * value. Pairing and adding a server over SSH do not need it.
 */
export type MissingJoinToken = {
  onGenerate: () => void
  generating: boolean
}

function Skeletons() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-4 w-3/4" />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Skeleton className="h-8" />
        <Skeleton className="h-8" />
        <Skeleton className="h-8" />
      </div>
      <Skeleton className="h-24 w-full" />
    </div>
  )
}

/** In place of a `webcasa join` command while there is no join token. */
function GenerateTokenFirst({ missing }: { missing: MissingJoinToken }) {
  const { t } = useI18n()
  return (
    <div className="mt-1 space-y-2 rounded-md border bg-background p-3">
      <p>{t('nodesJoin.guide.generateTokenFirst.description')}</p>
      <Button
        type="button"
        size="sm"
        onClick={missing.onGenerate}
        disabled={missing.generating}
      >
        {missing.generating ? (
          <Loader2 className="mr-1 h-4 w-4 animate-spin" />
        ) : (
          <Key className="mr-1 h-4 w-4" />
        )}
        {t('nodesJoin.guide.generateTokenFirst.button')}
      </Button>
    </div>
  )
}

/**
 * How to add a worker node, for both ways a worker can reach this control
 * plane: over a private network they share, or over the internet through the
 * managed WireGuard mesh — which, when it is off, onboards instead of
 * disappearing.
 */
export function WorkerJoinGuide({
  token,
  missingToken,
}: {
  token: string | null
  missingToken?: MissingJoinToken
}) {
  const { t } = useI18n()
  const {
    data: mesh,
    isLoading,
    error,
    refetch,
    isFetching,
  } = useWireguardMesh()
  const [path, setPath] = useState<JoinPath | null>(null)
  const activePath = path ?? defaultJoinPath(mesh)
  const { url, configured } = joinUrl(mesh, window.location.origin)

  return (
    <div className="rounded-lg border bg-muted/30 p-4 space-y-4">
      <div>
        <p className="text-sm font-medium">{t('nodesJoin.guide.title')}</p>
        <p className="text-sm text-muted-foreground">
          {t('nodesJoin.guide.subtitle')}
        </p>
      </div>

      {!configured && (
        <Alert className="border-amber-500/30 bg-amber-500/5">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <AlertTitle className="text-amber-700 dark:text-amber-400">
            {t('nodesJoin.guide.noExternalUrl.title')}
          </AlertTitle>
          <AlertDescription className="text-amber-700 dark:text-amber-300">
            {t('nodesJoin.guide.noExternalUrl.beforeLink', { url })}
            <Link to="/settings" className="font-medium underline">
              {t('nodesJoin.guide.noExternalUrl.link')}
            </Link>
            {t('nodesJoin.guide.noExternalUrl.afterLink')}
          </AlertDescription>
        </Alert>
      )}

      <Tabs
        value={activePath}
        onValueChange={(value) => setPath(value as JoinPath)}
      >
        <TabsList className="w-full">
          <TabsTrigger value="private" icon={Network}>
            {t('nodesJoin.guide.tab.private')}
          </TabsTrigger>
          <TabsTrigger value="internet" icon={Globe}>
            {t('nodesJoin.guide.tab.internet')}
          </TabsTrigger>
        </TabsList>

        <TabsContent
          value="private"
          className="mt-4 space-y-3 text-sm text-muted-foreground"
        >
          <p>{t('nodesJoin.guide.private.intro')}</p>
          <Step number={1} title={t('nodesJoin.guide.step.installTemps')}>
            <InstallCommandLine />
          </Step>
          <Step number={2} title={t('nodesJoin.guide.step.joinCluster')}>
            {missingToken ? (
              <GenerateTokenFirst missing={missingToken} />
            ) : (
              <>
                <CommandLine command={joinCommand(url, token, 'private')} />
                <p className="mt-1 text-xs">
                  {t('nodesJoin.guide.private.replaceIpBefore')}
                  <code>&lt;worker-private-ip&gt;</code>
                  {t('nodesJoin.guide.private.replaceIpMiddle')}
                  <code>10.0.0.5</code>
                  {t('nodesJoin.guide.private.replaceIpAfter')}
                </p>
              </>
            )}
          </Step>
          <Step number={3} title={t('nodesJoin.guide.step.startAgent')}>
            <CommandLine command={AGENT_SERVICE_COMMAND} />
            <p className="mt-1 text-xs">
              {t('nodesJoin.guide.private.startAgentDesc')}{' '}
              <WithoutSystemdNote />
            </p>
          </Step>
        </TabsContent>

        <TabsContent
          value="internet"
          className="mt-4 space-y-3 text-sm text-muted-foreground"
        >
          {isLoading ? (
            <Skeletons />
          ) : error || !mesh ? (
            <QueryErrorAlert
              title={t('nodesJoin.guide.meshLoadErrorTitle')}
              error={error}
              onRetry={() => void refetch()}
              retrying={isFetching}
            />
          ) : (
            <InternetJoin
              mesh={mesh}
              url={url}
              token={token}
              missingToken={missingToken}
            />
          )}
        </TabsContent>
      </Tabs>

      <a
        href="https://web.casa/en/docs/agentless-ssh/overview/"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
      >
        {t('nodesJoin.guide.docsLink')}
        <ExternalLink className="h-3 w-3" />
      </a>
    </div>
  )
}

function InternetJoin({
  mesh,
  url,
  token,
  missingToken,
}: {
  mesh: WireguardMeshStatusResponse
  url: string
  token: string | null
  missingToken?: MissingJoinToken
}) {
  const { t } = useI18n()
  if (mesh.state === 'disabled') return <MeshOnboarding mesh={mesh} />

  if (mesh.state === 'starting') {
    return (
      <Alert>
        <Loader2 className="h-4 w-4 animate-spin" />
        <AlertTitle>{t('nodesJoin.guide.internet.startingTitle')}</AlertTitle>
        <AlertDescription>{mesh.reason}</AlertDescription>
      </Alert>
    )
  }

  return (
    <InternetJoinReady
      mesh={mesh}
      url={url}
      token={token}
      missingToken={missingToken}
    />
  )
}

function InternetJoinReady({
  mesh,
  url,
  token,
  missingToken,
}: {
  mesh: WireguardMeshStatusResponse
  url: string
  token: string | null
  missingToken?: MissingJoinToken
}) {
  const { t } = useI18n()
  const [method, setMethod] = useState<InternetJoinMethod | null>(null)
  const active = method ?? defaultInternetMethod(mesh, url)
  const urlReachable = joinUrlReachableFromOutside(url)

  return (
    <>
      <p>{t('nodesJoin.guide.internet.intro', { cidr: mesh.cidr ?? '' })}</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Button
          type="button"
          size="sm"
          variant={active === 'ssh' ? 'default' : 'outline'}
          onClick={() => setMethod('ssh')}
        >
          <KeyRound className="mr-1 h-4 w-4" />
          {t('nodesJoin.guide.internet.method.ssh')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={active === 'pair' ? 'default' : 'outline'}
          onClick={() => setMethod('pair')}
        >
          <Link2 className="mr-1 h-4 w-4" />
          {t('nodesJoin.guide.internet.method.pair')}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={active === 'url' ? 'default' : 'outline'}
          onClick={() => setMethod('url')}
        >
          <Globe className="mr-1 h-4 w-4" />
          {t('nodesJoin.guide.internet.method.url')}
        </Button>
      </div>
      {active === 'ssh' ? (
        <SshEnrollNode mesh={mesh} />
      ) : active === 'pair' ? (
        <PairNode mesh={mesh} />
      ) : (
        <UrlJoin
          mesh={mesh}
          url={url}
          token={token}
          missingToken={missingToken}
          urlReachable={urlReachable}
        />
      )}
      <PendingPairings />
    </>
  )
}

function UrlJoin({
  mesh,
  url,
  token,
  missingToken,
  urlReachable,
}: {
  mesh: WireguardMeshStatusResponse
  url: string
  token: string | null
  missingToken?: MissingJoinToken
  urlReachable: boolean
}) {
  const { t } = useI18n()
  if (offersOutboundJoin(mesh, url)) {
    return <OutboundJoin mesh={mesh} url={url} />
  }
  const httpsOnlyMissing =
    urlReachable &&
    !joinUrlIsHttps(url) &&
    !!mesh.control_plane?.endpoint?.trim() &&
    !mesh.control_plane.endpoint_is_private
  return (
    <>
      {httpsOnlyMissing && (
        <Alert className="border-amber-500/30 bg-amber-500/5">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <AlertTitle className="text-amber-700 dark:text-amber-400">
            {t('nodesJoin.guide.urlJoin.httpsMissing.title')}
          </AlertTitle>
          <AlertDescription className="text-amber-700 dark:text-amber-300">
            {t('nodesJoin.guide.urlJoin.httpsMissing.beforeCode', { url })}
            <code>webcasa join</code>
            {t('nodesJoin.guide.urlJoin.httpsMissing.beforeLink')}
            <Link to="/settings" className="font-medium underline">
              {t('nodesJoin.guide.urlJoin.httpsMissing.link')}
            </Link>
            {t('nodesJoin.guide.urlJoin.httpsMissing.afterLink')}
          </AlertDescription>
        </Alert>
      )}
      {!urlReachable && (
        <Alert className="border-amber-500/30 bg-amber-500/5">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <AlertTitle className="text-amber-700 dark:text-amber-400">
            {t('nodesJoin.guide.urlJoin.notReachable.title', { url })}
          </AlertTitle>
          <AlertDescription className="text-amber-700 dark:text-amber-300">
            {t('nodesJoin.guide.urlJoin.notReachable.beforeStrong')}
            <strong>{t('nodesJoin.guide.internet.method.pair')}</strong>
            {t('nodesJoin.guide.urlJoin.notReachable.beforeLink')}
            <Link to="/settings" className="font-medium underline">
              {t('nodesJoin.guide.urlJoin.notReachable.link')}
            </Link>
            {t('nodesJoin.guide.urlJoin.notReachable.afterLink')}
          </AlertDescription>
        </Alert>
      )}
      {mesh.control_plane?.endpoint_is_private && (
        <Alert className="border-amber-500/30 bg-amber-500/5">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <AlertTitle className="text-amber-700 dark:text-amber-400">
            {t('nodesJoin.guide.urlJoin.privateEndpoint.title')}
          </AlertTitle>
          <AlertDescription className="text-amber-700 dark:text-amber-300">
            {t('nodesJoin.guide.urlJoin.privateEndpoint.beforeServe', {
              endpoint: mesh.control_plane.endpoint ?? '',
              pairMethod: t('nodesJoin.guide.internet.method.pair'),
            })}
            <code>webcasa serve</code>
            {t('nodesJoin.guide.urlJoin.privateEndpoint.beforePrivateFlag')}
            <code>--private-address &lt;this server&apos;s public IP&gt;</code>
            {t('nodesJoin.guide.urlJoin.privateEndpoint.beforeWgFlag')}
            <code>--wg-endpoint &lt;public-ip&gt;:&lt;port&gt;</code>
            {t('nodesJoin.guide.urlJoin.privateEndpoint.afterWgFlag')}
          </AlertDescription>
        </Alert>
      )}
      <Step number={1} title={t('nodesJoin.guide.urlJoin.step.openPort')}>
        <p className="mt-1">
          {controlPlaneMeshPort(mesh) === mesh.listen_port ? (
            <>
              {t('nodesJoin.guide.urlJoin.openPortSameBefore')}
              <code>{mesh.listen_port}</code>
              {t('nodesJoin.guide.urlJoin.openPortSameAfter')}
            </>
          ) : (
            <>
              {t('nodesJoin.guide.urlJoin.openPortForwardedBefore')}
              <code>{controlPlaneMeshPort(mesh)}</code>
              {t('nodesJoin.guide.urlJoin.openPortForwardedMiddle1')}
              <code>{mesh.listen_port}</code>
              {t('nodesJoin.guide.urlJoin.openPortForwardedMiddle2')}
              <code>{mesh.listen_port}</code>
              {t('nodesJoin.guide.urlJoin.openPortForwardedAfter')}
            </>
          )}
        </p>
      </Step>
      <Step number={2} title={t('nodesJoin.guide.step.installTemps')}>
        <InstallCommandLine />
      </Step>
      <Step number={3} title={t('nodesJoin.guide.step.joinCluster')}>
        {missingToken ? (
          <GenerateTokenFirst missing={missingToken} />
        ) : (
          <>
            <CommandLine command={joinCommand(url, token, 'internet')} />
            <p className="mt-1 text-xs">
              {t('nodesJoin.guide.urlJoin.replacePublicIpBefore')}
              <code>&lt;worker-public-ip&gt;</code>
              {t('nodesJoin.guide.urlJoin.replacePublicIpAfter')}
            </p>
          </>
        )}
      </Step>
      <Step number={4} title={t('nodesJoin.guide.step.startAgent')}>
        <CommandLine command={AGENT_SERVICE_COMMAND} />
        <p className="mt-1 text-xs">
          {t('nodesJoin.guide.urlJoin.startAgentBefore')} <WithoutSystemdNote />{' '}
          {t('nodesJoin.guide.urlJoin.startAgentNatBefore')}
          <code>
            webcasa agent --wg-endpoint &lt;public-ip&gt;:{mesh.listen_port}
          </code>
          {t('nodesJoin.guide.urlJoin.startAgentNatAfter')}
        </p>
      </Step>
    </>
  )
}

/**
 * The outbound join takes a per-node enrollment token, never the shared join
 * token (the server refuses it there: it has no use count). Each command
 * carries a fresh single-use token that expires in an hour.
 */
function OutboundJoinCommand({ url }: { url: string }) {
  const { t } = useI18n()
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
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
  const create = () =>
    mint.mutate({ body: { max_uses: 1, ttl_secs: ENROLLMENT_TOKEN_TTL_SECS } })
  if (!mint.data) {
    return (
      <div className="mt-1 space-y-2 rounded-md border bg-background p-3">
        <p>{t('nodesJoin.guide.outbound.commandPrompt')}</p>
        <Button
          type="button"
          size="sm"
          onClick={create}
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
  return (
    <>
      <CommandLine command={outboundJoinCommand(url, mint.data.token)} />
      <p className="mt-1 text-xs">
        {t('nodesJoin.guide.outbound.expiresBefore')}
        <TimeAgo date={mint.data.expires_at} />
        {t('nodesJoin.guide.outbound.expiresAfter')}
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto p-0 text-xs"
          onClick={create}
          disabled={mint.isPending}
        >
          {t('nodesJoin.addWorker.joinCommand.createAnother')}
        </Button>
      </p>
      {verificationDialog}
    </>
  )
}

const ENROLLMENT_TOKEN_TTL_SECS = 3600

/**
 * The worker joins with no public address (ADR 055): it sends its WireGuard
 * key over HTTPS and dials this server, so only this server's mesh port has
 * to be open.
 */
function OutboundJoin({
  mesh,
  url,
}: {
  mesh: WireguardMeshStatusResponse
  url: string
}) {
  const { t } = useI18n()
  const port = controlPlaneMeshPort(mesh)
  const peers = formatOutboundPeerReach(mesh.hub, t)
  return (
    <>
      <Step number={1} title={t('nodesJoin.guide.outbound.step.openPort')}>
        <p className="mt-1">
          {t('nodesJoin.guide.outbound.openPortBefore')}
          <code>{port}</code>
          {t('nodesJoin.guide.outbound.openPortMiddle')}
          {port !== mesh.listen_port && (
            <>
              {t('nodesJoin.guide.outbound.openPortForwardedBefore')}
              <code>{mesh.listen_port}</code>
              {t('nodesJoin.guide.outbound.openPortForwardedAfter')}
            </>
          )}
          {t('nodesJoin.guide.outbound.openPortAfter')}
        </p>
      </Step>
      <Step number={2} title={t('nodesJoin.guide.step.installTemps')}>
        <InstallCommandLine />
      </Step>
      <Step number={3} title={t('nodesJoin.guide.step.joinCluster')}>
        <OutboundJoinCommand url={url} />
        <p className="mt-1 text-xs">
          {t('nodesJoin.guide.outbound.joinNoteBefore')}
          <code>{mesh.control_plane?.endpoint}</code>
          {t('nodesJoin.guide.outbound.joinNoteAfter')}
        </p>
      </Step>
      <Step number={4} title={t('nodesJoin.guide.step.startAgent')}>
        <CommandLine command={AGENT_SERVICE_COMMAND} />
        <p className="mt-1 text-xs">
          {t('nodesJoin.guide.outbound.startAgentDesc')} <WithoutSystemdNote />
        </p>
        <p className="mt-1 text-xs">
          {'via' in peers ? (
            t('nodesJoin.guide.outbound.peerVia', { via: peers.via })
          ) : (
            <>
              {t('nodesJoin.guide.outbound.peerNeedsHubBefore')}
              <strong>
                {t('nodesJoin.guide.outbound.peerNeedsHubLocation')}
              </strong>
              {t('nodesJoin.guide.outbound.peerNeedsHubAfter')}
            </>
          )}
          {t('nodesJoin.guide.outbound.directConnectBefore')}
          <code>
            webcasa agent --wg-endpoint &lt;public-ip&gt;:{mesh.listen_port}
          </code>
          {t('nodesJoin.guide.outbound.directConnectAfter')}
        </p>
      </Step>
    </>
  )
}

/** Pairings list, polled fast while any is in progress. */
function usePairings() {
  return useQuery({
    ...nodePairingListOptions(),
    refetchInterval: (query) =>
      pendingPairings(query.state.data?.pairings).length > 0 ? 3_000 : 30_000,
  })
}

/** The current time, updated every `intervalMs`, for relative times. */
function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs])
  return now
}

/** Pair a worker this server can reach (ADR 048 D2b): one command on it. */
function PairNode({ mesh }: { mesh: WireguardMeshStatusResponse }) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [address, setAddress] = useState('')
  const [name, setName] = useState('')
  const [created, setCreated] = useState<{
    command: string
    pairing: NodePairingResponse
  } | null>(null)
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  const create = useMutation({
    ...nodePairingCreateMutation(),
    onSuccess: async (data) => {
      setCreated({ command: data.join_command, pairing: data.pairing })
      await queryClient.invalidateQueries({
        queryKey: nodePairingListOptions().queryKey,
      })
    },
    onError: (error, variables) => {
      if (handleSensitiveActionError(error, () => create.mutate(variables)))
        return
      toast.error(t('nodesJoin.guide.pair.createErrorTitle'), {
        description: problemDetail(
          error,
          t('nodesJoin.guide.pair.createErrorFallback')
        ),
      })
    },
  })
  const submit = () =>
    create.mutate({
      body: { address: address.trim(), name: name.trim() || null },
    })

  return (
    <div className="space-y-3">
      <p>{t('nodesJoin.guide.pair.intro')}</p>
      <p className="text-xs">
        {t('nodesJoin.guide.pair.macNoteBefore')}
        <strong>{t('nodesJoin.guide.pair.macNoteAddWorker')}</strong>
        {t('nodesJoin.guide.pair.macNoteMiddle')}
        <strong>{t('nodesJoin.script.os.macosLabel')}</strong>
        {t('nodesJoin.guide.pair.macNoteAfter')}
      </p>
      <Step number={1} title={t('nodesJoin.guide.pair.step1Title')}>
        <p className="mt-1">
          {t('nodesJoin.guide.pair.step1Before')}
          <code>{mesh.listen_port}</code>
          {t('nodesJoin.guide.pair.step1After')}
        </p>
      </Step>
      <Step number={2} title={t('nodesJoin.guide.pair.step2Title')}>
        <form
          className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <div className="space-y-1">
            <Label htmlFor="pair-address">
              {t('nodesJoin.guide.pair.addressLabel')}
            </Label>
            <Input
              id="pair-address"
              placeholder="203.0.113.10"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="pair-name">
              {t('nodesJoin.guide.pair.nameLabel')}
            </Label>
            <Input
              id="pair-name"
              placeholder="worker-1"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <Button type="submit" disabled={!address.trim() || create.isPending}>
            {create.isPending && (
              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            )}
            {t('nodesJoin.guide.pair.createButton')}
          </Button>
        </form>
      </Step>
      {created && (
        <CreatedPairing
          command={created.command}
          created={created.pairing}
          onCreateAgain={() =>
            create.mutate({
              body: {
                address: address.trim() || created.pairing.node_endpoint || '',
                name: name.trim() || null,
              },
            })
          }
          creating={create.isPending}
        />
      )}
      {verificationDialog}
    </div>
  )
}

/**
 * Step 4 for the pairing just created: its one-time command while it can
 * still be used, with its live progress and expiry, and a way to start over
 * once it expired or was cancelled.
 */
function CreatedPairing({
  command,
  created,
  onCreateAgain,
  creating,
}: {
  command: string
  created: NodePairingResponse
  onCreateAgain: () => void
  creating: boolean
}) {
  const { t } = useI18n()
  const { data } = usePairings()
  const now = useNow(15_000)
  // The server pins the command to the release it runs; this reads the
  // same version to say which one, as the Add worker panel does.
  const release = usePlaneRelease()
  const listed = data?.pairings.find((pairing) => pairing.id === created.id)
  const pairing = pairingAsOf(listed ?? created, now)
  const { label, tone, hint } = formatPairingProgress(pairing, t)
  const badge = (
    <Badge variant="default" className={`${TONE_CLASSES[tone]} text-xs`}>
      {label}
    </Badge>
  )

  if (pairingEnded(pairing)) {
    return (
      <Step
        number={3}
        title={t('nodesJoin.guide.pair.endedStepTitle', {
          name: pairing.name,
        })}
      >
        <Alert className="mt-1 border-amber-500/30 bg-amber-500/5">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <AlertTitle className="text-amber-700 dark:text-amber-400">
            {pairing.status === 'cancelled'
              ? t('nodesJoin.guide.pair.cancelledTitle')
              : t('nodesJoin.guide.pair.expiredTitle')}
          </AlertTitle>
          <AlertDescription className="space-y-2 text-amber-700 dark:text-amber-300">
            <p>
              {t('nodesJoin.guide.pair.endedCommandInvalid')}{' '}
              {pairing.status === 'expired' && (
                <>{t('nodesJoin.guide.pair.expiredNoAnswer')} </>
              )}
              {pairing.node_endpoint ? (
                <>
                  {t('nodesJoin.guide.pair.newPairingEndpointBefore')}
                  <code>{pairing.node_endpoint}</code>
                  {t('nodesJoin.guide.pair.newPairingEndpointAfter')}
                </>
              ) : (
                t('nodesJoin.guide.pair.newPairingGeneric')
              )}
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onCreateAgain}
              disabled={creating}
            >
              {creating ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Link2 className="mr-1 h-4 w-4" />
              )}
              {t('nodesJoin.guide.pair.createNewButton')}
            </Button>
          </AlertDescription>
        </Alert>
      </Step>
    )
  }

  if (pairing.status === 'completed') {
    return (
      <Step
        number={3}
        title={t('nodesJoin.guide.pair.completedStepTitle', {
          name: pairing.name,
        })}
      >
        <div className="mt-1 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <span>
            {t('nodesJoin.guide.pair.completedMessage', { name: pairing.name })}
          </span>
          {badge}
        </div>
        <p className="mt-1 text-xs">
          {t('nodesJoin.guide.pair.completedAgentNote')}
        </p>
        <CommandLine command={AGENT_SERVICE_COMMAND} />
      </Step>
    )
  }

  return (
    <Step
      number={3}
      title={t('nodesJoin.guide.pair.activeStepTitle', { name: pairing.name })}
    >
      <div className="mt-1">
        <WorkerJoinScript
          command={command}
          install={release.install}
          pending={release.pending}
        />
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
        {badge}
        <span>
          {t('nodesJoin.guide.pair.expiresPrefix')}
          <TimeAgo date={pairing.expires_at} />
        </span>
      </div>
      {hint && (
        <p className="mt-1 text-xs">
          <WithCode text={hint} />
        </p>
      )}
      <p className="mt-1 text-xs">
        {t('nodesJoin.guide.pair.secretNoteBefore')}
        <code>{pairing.node_endpoint}</code>
        {t('nodesJoin.guide.pair.secretNoteAfter')}
      </p>
      <p className="mt-1 text-xs">
        {t('nodesJoin.guide.pair.pipeNoteBefore')}
        <code>webcasa join --pair -</code>
        {t('nodesJoin.guide.pair.pipeNoteAfter')}
      </p>
    </Step>
  )
}

/** Pairings in progress, with why a node has not been reached yet. */
function PendingPairings() {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const { data, error, refetch, isFetching } = usePairings()
  const cancel = useMutation({
    ...nodePairingCancelMutation(),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: nodePairingListOptions().queryKey,
      }),
    onError: (error) =>
      toast.error(t('nodesJoin.guide.pendingPairings.cancelErrorTitle'), {
        description: problemDetail(error, t('nodesJoin.common.tryAgain')),
      }),
  })
  if (error) {
    return (
      <QueryErrorAlert
        title={t('nodesJoin.guide.pendingPairings.loadErrorTitle')}
        error={error}
        onRetry={() => void refetch()}
        retrying={isFetching}
      />
    )
  }
  const pending = pendingPairings(data?.pairings)
  if (pending.length === 0) return null

  return (
    <div className="space-y-2 rounded-md border bg-background p-3">
      <p className="text-xs font-medium text-foreground">
        {t('nodesJoin.guide.pendingPairings.title')}
      </p>
      {pending.map((pairing) => {
        const { label, tone, hint } = formatPairingProgress(pairing, t)
        const cancelTitle = t('nodesJoin.guide.pendingPairings.cancelTitle')
        return (
          <div key={pairing.id} className="flex items-start gap-2 text-xs">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-foreground">
                {pairing.name}{' '}
                <span className="font-mono text-muted-foreground">
                  {pairing.node_endpoint ??
                    t('nodesJoin.guide.pendingPairings.joinedOutbound')}
                </span>
              </p>
              {hint && (
                <p className="text-muted-foreground">
                  <WithCode text={hint} />
                </p>
              )}
            </div>
            <Badge
              variant="default"
              className={`${TONE_CLASSES[tone]} text-xs`}
            >
              {label}
            </Badge>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-6 w-6"
              title={cancelTitle}
              aria-label={cancelTitle}
              disabled={cancel.isPending}
              onClick={() =>
                cancel.mutate({ path: { pairing_id: pairing.id } })
              }
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        )
      })}
    </div>
  )
}

function MeshOnboarding({ mesh }: { mesh: WireguardMeshStatusResponse }) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  const enable = useMutation({
    ...wireguardMeshEnableMutation(),
    onSuccess: async () => {
      toast.success(t('nodesJoin.guide.onboarding.enableSuccessTitle'), {
        description: t('nodesJoin.guide.onboarding.enableSuccessDescription'),
      })
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: wireguardMeshStatusGetOptions().queryKey,
        }),
        queryClient.invalidateQueries({
          queryKey: adminListNodesOptions().queryKey,
        }),
      ])
    },
    onError: (error, variables) => {
      if (handleSensitiveActionError(error, () => enable.mutate(variables)))
        return
      toast.error(t('nodesJoin.guide.onboarding.enableErrorTitle'), {
        description: problemDetail(
          error,
          t('nodesJoin.guide.onboarding.enableErrorFallback')
        ),
      })
    },
  })

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3 rounded-md border bg-background p-3">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
        <div className="space-y-1">
          <p className="font-medium text-foreground">
            {t('nodesJoin.guide.onboarding.title')}
          </p>
          <p>{t('nodesJoin.guide.onboarding.description')}</p>
        </div>
      </div>
      <ul className="list-disc space-y-1 pl-5 text-xs">
        <li>
          {t('nodesJoin.guide.onboarding.bulletCidrBefore')}
          <code>{mesh.pool_cidr}</code>
          {t('nodesJoin.guide.onboarding.bulletCidrAfter')}
        </li>
        <li>
          {t('nodesJoin.guide.onboarding.bulletPortBefore')}
          <code>{mesh.listen_port}</code>
          {t('nodesJoin.guide.onboarding.bulletPortAfter')}
        </li>
        <li>{t('nodesJoin.guide.onboarding.bulletOs')}</li>
        <li>{t('nodesJoin.guide.onboarding.bulletExisting')}</li>
      </ul>

      {mesh.ca_rotation_required ? (
        <MeshCaRotationRequired mesh={mesh} />
      ) : mesh.enable_blocker ? (
        <Alert className="border-amber-500/30 bg-amber-500/5">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <AlertTitle className="text-amber-700 dark:text-amber-400">
            {t('nodesJoin.guide.onboarding.blockedTitle')}
          </AlertTitle>
          <AlertDescription className="text-amber-700 dark:text-amber-300">
            {mesh.enable_blocker}
          </AlertDescription>
        </Alert>
      ) : (
        <Button
          onClick={() => setConfirmOpen(true)}
          disabled={!mesh.can_enable || enable.isPending}
        >
          {enable.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin mr-1" />
          ) : (
            <ShieldCheck className="h-4 w-4 mr-1" />
          )}
          {t('nodesJoin.guide.onboarding.enableButton')}
        </Button>
      )}

      <div>
        <p className="text-xs">{t('nodesJoin.guide.onboarding.cliHint')}</p>
        <CommandLine command={mesh.enable_command} />
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('nodesJoin.guide.onboarding.confirmTitle')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('nodesJoin.guide.onboarding.confirmDescription', {
                port: mesh.listen_port,
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={() => enable.mutate({ body: {} })}>
              {t('nodesJoin.guide.onboarding.confirmAction')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {verificationDialog}
    </div>
  )
}

/** A node's mesh connection for the node table. */
export function MeshConnectionBadge({
  connection,
  address,
  checks,
}: {
  connection: WireguardMeshNodeConnection
  address: string | null | undefined
  /** The control plane's checks for this node; problems get a fix popover. */
  checks?: WireguardMeshCheck[]
}) {
  const { t, tPlural, formatNumber } = useI18n()
  const { label, tone, hint } = formatMeshConnectionLabel(connection, t)
  const problems = meshProblems(checks)
  return (
    <div className="min-w-0" title={problems.length > 0 ? undefined : hint}>
      <Badge variant="default" className={`${TONE_CLASSES[tone]} text-xs`}>
        {label}
      </Badge>
      {address && (
        <span className="mt-0.5 block font-mono text-xs text-muted-foreground">
          {address}
        </span>
      )}
      {problems.length > 0 && (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="mt-0.5 block text-xs text-amber-700 underline-offset-2 hover:underline dark:text-amber-400"
              onClick={(event) => event.stopPropagation()}
            >
              {tPlural(
                problems.length,
                'nodesJoin.guide.connection.fixOne',
                'nodesJoin.guide.connection.fixMany',
                { count: formatNumber(problems.length) }
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent
            className="w-[calc(100vw-2rem)] space-y-3 text-xs sm:w-96"
            onClick={(event) => event.stopPropagation()}
          >
            {problems.map((check) => (
              <div key={check.label}>
                <p className="font-medium text-foreground">
                  {check.label}: <WithCode text={check.detail} />
                </p>
                {check.fix && (
                  <p className="mt-0.5 text-muted-foreground">
                    <WithCode text={check.fix} />
                  </p>
                )}
              </div>
            ))}
            <p className="border-t pt-2 text-muted-foreground">
              {t('nodesJoin.guide.connection.doctorBefore')}
              <code>webcasa doctor mesh</code>
              {t('nodesJoin.guide.connection.doctorAfter')}
            </p>
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}
