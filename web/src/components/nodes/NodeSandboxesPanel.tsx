// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Info, Loader2, Terminal, Trash2 } from 'lucide-react'
import {
  useMutation,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  adminDrainStatusQueryKey,
  adminGetNodeQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  NodeEvictionResponse,
  NodeSandboxesResponse,
} from './node-eviction'
import { Alert, AlertDescription } from '@/components/ui/alert'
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
import { Card, CardContent } from '@/components/ui/card'
import { CopyButton } from '@/components/ui/copy-button'
import { ResponsivePagination } from '@/components/ui/responsive-pagination'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useAuth } from '@/contexts/AuthContext-shared'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { useI18n, type TranslateFn } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import { WORKER_NODES_URL } from '@/lib/worker-nodes'
import { PlatformFeatureNotice } from '@/components/platform/PlatformFeatureNotice'
import { WorkerNodeRequiredAlert } from './WorkerNodeRequiredBanner'
import { SANDBOX_SETTINGS_PATH } from '@/pages/sandbox-settings/sections'
import {
  formatNodeSandboxesFailure,
  isControlPlaneWithoutWorkloads,
} from './node-sandboxes-state'
import {
  evictionReportFromProblem,
  evictionReportFromResponse,
  evictionReportHasDetails,
  evictionReportNeedsAttention,
  isEvictionInProgress,
  withHttpStatus,
  type EvictionReport,
} from './node-eviction'

const SANDBOX_SETTINGS_URL = SANDBOX_SETTINGS_PATH

/**
 * Every live sandbox on a worker node, from all users (ADR-048). The query
 * lives in the page so the tab strip can show the count before this panel
 * mounts.
 */
export function NodeSandboxesPanel({
  nodeId,
  nodeName,
  canSee,
  query,
  page,
  onPageChange,
  sandboxesAvailable = true,
  sandboxesLocal,
}: {
  /** Addressed by id: the server reads a digit-only name as an id. */
  nodeId: number
  nodeName: string
  /** Listing other users' sandboxes is admin-only on the server. */
  canSee: boolean
  query: UseQueryResult<NodeSandboxesResponse, Error>
  page: number
  onPageChange: (page: number) => void
  /**
   * `PlatformFeatures.sandboxes`: the server serves the sandbox API at all.
   * When false the page does not query it, and this says why.
   */
  sandboxesAvailable?: boolean
  /**
   * `PlatformFeatures.sandboxes_local`: the control plane runs sandboxes on
   * its own host. `false` on a control plane that runs no workloads
   * (ADR 063), where its node page explains that sandboxes run on workers.
   */
  sandboxesLocal?: boolean
}) {
  const { t, formatRelativeTime } = useI18n()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [confirmEvict, setConfirmEvict] = useState(false)
  // What the last eviction left behind (unconfirmed containers, sandboxes it
  // could not destroy). Kept on screen, not only in a toast, because the
  // operator has to copy the cleanup commands onto the node.
  const [report, setReport] = useState<EvictionReport | null>(null)
  // Evicting destroys other users' data: browser sessions re-verify (MFA),
  // the same as draining a node.
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()
  const evict = useMutation({
    // The generated mutation throws only the Problem body, which carries no
    // HTTP status; keep it so a 409 and a 503 can be told apart.
    mutationFn: async (_variables: {
      path: { node: string }
    }): Promise<NodeEvictionResponse> => {
      throw withHttpStatus(
        { detail: t('nodesWorkloads.sandboxes.evict.notEnabled') },
        501
      )
    },
    onSuccess: (data) => {
      const result = evictionReportFromResponse(data)
      setReport(evictionReportNeedsAttention(result) ? result : null)
      if (result.containersUnconfirmed.length > 0) {
        toast.warning(
          t('nodesWorkloads.sandboxes.toast.evictUnconfirmedTitle', {
            destroyedCount: result.destroyed.length,
            nodeName: data.node.name,
            unconfirmedCount: result.containersUnconfirmed.length,
          }),
          {
            description: t(
              'nodesWorkloads.sandboxes.toast.evictUnconfirmedDescription'
            ),
            duration: 15_000,
          }
        )
      } else {
        toast.success(
          t('nodesWorkloads.sandboxes.toast.evictSuccess', {
            count: result.destroyed.length,
            nodeName: data.node.name,
          })
        )
      }
      onPageChange(1)
    },
    onError: (error, variables) => {
      if (handleSensitiveActionError(error, () => evict.mutate(variables)))
        return
      if (isEvictionInProgress(error)) {
        toast.info(
          t('nodesWorkloads.sandboxes.toast.evictInProgressTitle', {
            nodeName,
          }),
          {
            description: problemDetail(
              error,
              t('nodesWorkloads.sandboxes.toast.evictInProgressDescription')
            ),
          }
        )
        return
      }
      const partial = evictionReportFromProblem(error)
      if (partial) {
        setReport(partial)
        toast.error(
          partial.failed.length > 0
            ? t('nodesWorkloads.sandboxes.toast.evictPartialFailedCount', {
                count: partial.failed.length,
                nodeName,
              })
            : t('nodesWorkloads.sandboxes.toast.evictPartialFailedGeneric', {
                nodeName,
              }),
          {
            description: t(
              'nodesWorkloads.sandboxes.toast.evictPartialDescription'
            ),
            duration: 15_000,
          }
        )
        return
      }
      toast.error(t('nodesWorkloads.sandboxes.toast.evictFailedTitle'), {
        description: problemDetail(
          error,
          t('nodesWorkloads.sandboxes.toast.evictFailedDescription')
        ),
      })
    },
    onSettled: () => {
      setConfirmEvict(false)
      // A partial eviction still destroyed some sandboxes. The node page's
      // Remove button reads the drain status, and the placement card shows
      // per-node counts, so refresh those too.
      const path = { path: { node_id: nodeId } }
      void queryClient.invalidateQueries({
        queryKey: [{ _id: 'listNodeSandboxes' }],
      })
      void queryClient.invalidateQueries({
        queryKey: adminDrainStatusQueryKey(path),
      })
      void queryClient.invalidateQueries({
        queryKey: adminGetNodeQueryKey(path),
      })
    },
  })

  // The list can shrink under us (polling, another admin evicting); never
  // strand the user on a page past the end.
  const total = query.data?.total ?? 0
  const pageSize = query.data?.page_size ?? 20
  const pages = Math.max(1, Math.ceil(total / pageSize))
  useEffect(() => {
    if (query.data && page > pages) onPageChange(pages)
  }, [query.data, page, pages, onPageChange])

  if (!canSee) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          {t('nodesWorkloads.sandboxes.adminOnly')}
        </CardContent>
      </Card>
    )
  }

  if (!sandboxesAvailable) {
    return (
      <PlatformFeatureNotice
        available={false}
        label={t('nodesWorkloads.sandboxes.featureLabel')}
      />
    )
  }

  if (query.isLoading) {
    return <NodeSandboxesSkeleton />
  }

  // A failed background refresh keeps showing the last good list (and any
  // open dialog); only a list that never loaded is replaced by the error.
  if (!query.data) {
    const failure = formatNodeSandboxesFailure(query.error, t)
    if (failure.kind === 'worker-node-required') {
      return (
        <WorkerNodeRequiredAlert
          reason={failure.reason}
          setupPath={failure.setupPath}
        />
      )
    }
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex items-center justify-between gap-2">
          <span>
            {t('nodesWorkloads.sandboxes.loadError', {
              message: failure.message,
            })}
          </span>
          <Button size="sm" variant="outline" onClick={() => query.refetch()}>
            {t('common.retry')}
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  const { node, sandboxes } = query.data
  // ADR 063: the control plane of a server that runs no workloads takes no
  // sandboxes. That is a fact about the server, not an error, so the tab
  // says it plainly and points at the workers.
  const noLocalWorkloads = isControlPlaneWithoutWorkloads(
    node.is_control_plane,
    sandboxesLocal
  )
  const refreshFailure = query.isError
    ? formatNodeSandboxesFailure(query.error, t)
    : undefined

  return (
    <Card>
      <CardContent className="px-0 pb-0 pt-0">
        {query.isError && (
          <div className="flex items-center justify-between gap-2 border-b px-4 py-2 text-xs text-destructive">
            <span>
              {t('nodesWorkloads.sandboxes.refreshError', {
                message:
                  refreshFailure?.kind === 'message'
                    ? refreshFailure.message
                    : (refreshFailure?.reason ?? ''),
              })}
            </span>
            <Button size="sm" variant="outline" onClick={() => query.refetch()}>
              {t('common.retry')}
            </Button>
          </div>
        )}
        {report && (
          <EvictionReportAlert
            report={report}
            onDismiss={() => setReport(null)}
          />
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 text-sm">
          <span className="text-muted-foreground">
            {noLocalWorkloads
              ? t('nodesWorkloads.sandboxes.controlPlaneNoWorkloads')
              : node.eligible
                ? t('nodesWorkloads.sandboxes.nodeAccepts')
                : t('nodesWorkloads.sandboxes.nodeRejects', {
                    reason:
                      node.reason ??
                      t('nodesWorkloads.sandboxes.notEligibleFallback'),
                  })}
          </span>
          <div className="flex items-center gap-3">
            {noLocalWorkloads ? (
              <Link
                to={WORKER_NODES_URL}
                className="text-sm underline underline-offset-2"
              >
                {t('nodesWorkloads.sandboxes.workerNodesLink')}
              </Link>
            ) : (
              <Link
                to={SANDBOX_SETTINGS_URL}
                className="text-sm underline underline-offset-2"
              >
                {t('nodesWorkloads.sandboxes.placementSettingsLink')}
              </Link>
            )}
            {total > 0 && (
              <Button
                size="sm"
                variant="outline"
                className="text-destructive"
                onClick={() => setConfirmEvict(true)}
              >
                <Trash2 className="mr-1 h-4 w-4" />
                {t('nodesWorkloads.sandboxes.destroyAll')}
              </Button>
            )}
          </div>
        </div>

        {sandboxes.length === 0 && noLocalWorkloads ? (
          <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
            <Info className="mb-2 h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {t('nodesWorkloads.sandboxes.emptyControlPlaneTitle')}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t('nodesWorkloads.sandboxes.emptyControlPlaneHintBefore')}{' '}
              <code className="font-mono">
                bunx @temps-sdk/cli sandbox create
              </code>
              {t('nodesWorkloads.sandboxes.emptyControlPlaneHintAfter')}
            </p>
          </div>
        ) : sandboxes.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
            <Terminal className="mb-2 h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {t('nodesWorkloads.sandboxes.emptyNodeTitle')}
            </p>
            {node.eligible && (
              <p className="mt-1 text-xs text-muted-foreground">
                {t('nodesWorkloads.sandboxes.emptyNodeHint')}{' '}
                <code className="font-mono">
                  bunx @temps-sdk/cli sandbox create --node {nodeName}
                </code>
              </p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>
                    {t('nodesWorkloads.sandboxes.table.sandbox')}
                  </TableHead>
                  <TableHead>
                    {t('nodesWorkloads.sandboxes.table.status')}
                  </TableHead>
                  <TableHead className="hidden md:table-cell">
                    {t('nodesWorkloads.sandboxes.table.kind')}
                  </TableHead>
                  <TableHead>
                    {t('nodesWorkloads.sandboxes.table.owner')}
                  </TableHead>
                  <TableHead className="hidden lg:table-cell">
                    {t('nodesWorkloads.sandboxes.table.image')}
                  </TableHead>
                  <TableHead className="hidden md:table-cell">
                    {t('nodesWorkloads.sandboxes.table.created')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sandboxes.map(({ sandbox, owner_user_id, owner_email }) => {
                  // The sandbox page is owner-scoped; link only to our own.
                  const ownedByMe = user != null && owner_user_id === user.id
                  const createdAgo = formatRelativeTime(sandbox.createdAt)
                  return (
                    <TableRow key={sandbox.id}>
                      <TableCell>
                        {ownedByMe ? (
                          <Link
                            to={`/sandboxes/${sandbox.id}`}
                            className="font-mono text-xs underline underline-offset-2"
                          >
                            {sandbox.id}
                          </Link>
                        ) : (
                          <span className="font-mono text-xs">
                            {sandbox.id}
                          </span>
                        )}
                        {/* Other users' sandboxes have no detail page, so
                            the columns hidden on small screens stay
                            readable here as secondary text. */}
                        <div className="mt-0.5 space-y-0.5 text-xs text-muted-foreground lg:hidden">
                          <p className="md:hidden">
                            {t('nodesWorkloads.sandboxes.mobileMeta', {
                              kind: kindLabel(sandbox.lifecycle, t),
                              createdAgo,
                            })}
                          </p>
                          <p className="max-w-[220px] truncate font-mono">
                            {sandbox.image ??
                              t(
                                'nodesWorkloads.sandboxes.platformDefaultImage'
                              )}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            sandbox.status === 'running'
                              ? 'default'
                              : 'secondary'
                          }
                          className={`text-xs ${
                            sandbox.status === 'running'
                              ? 'bg-green-500/15 text-green-700 dark:text-green-400 border-green-500/20'
                              : ''
                          }`}
                        >
                          {sandboxStatusLabel(sandbox.status, t)}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm">
                        {kindLabel(sandbox.lifecycle, t)}
                      </TableCell>
                      <TableCell className="text-sm">
                        {owner_email ??
                          (owner_user_id != null
                            ? t('nodesWorkloads.sandboxes.ownerUser', {
                                id: owner_user_id,
                              })
                            : t('nodesWorkloads.sandboxes.ownerSystem'))}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <span className="block max-w-[250px] truncate font-mono text-xs text-muted-foreground">
                          {sandbox.image ??
                            t('nodesWorkloads.sandboxes.platformDefaultImage')}
                        </span>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                        {createdAgo}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
            {pages > 1 && (
              <div className="border-t px-4 py-2">
                <ResponsivePagination
                  page={page}
                  pageSize={pageSize}
                  total={total}
                  totalPages={pages}
                  onPageChange={onPageChange}
                  ariaLabel={t('nodesWorkloads.sandboxes.paginationAriaLabel')}
                />
              </div>
            )}
          </div>
        )}
      </CardContent>

      <AlertDialog open={confirmEvict} onOpenChange={setConfirmEvict}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('nodesWorkloads.sandboxes.confirmEvict.title', {
                count: total,
                nodeName,
              })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('nodesWorkloads.sandboxes.confirmEvict.description')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={evict.isPending}>
              {t('common.cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={evict.isPending}
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault()
                evict.mutate({ path: { node: String(nodeId) } })
              }}
            >
              {evict.isPending && (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              )}
              {t('nodesWorkloads.sandboxes.destroyAll')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {verificationDialog}
    </Card>
  )
}

function kindLabel(lifecycle: string | undefined, t: TranslateFn): string {
  return lifecycle === 'workspace'
    ? t('nodesWorkloads.sandboxes.kind.workspace')
    : t('nodesWorkloads.sandboxes.kind.ephemeral')
}

function sandboxStatusLabel(status: string, t: TranslateFn): string {
  switch (status) {
    case 'running':
      return t('nodesWorkloads.sandboxes.status.running')
    case 'stopped':
      return t('nodesWorkloads.sandboxes.status.stopped')
    case 'suspended':
      return t('nodesWorkloads.sandboxes.status.suspended')
    case 'creating':
      return t('nodesWorkloads.sandboxes.status.creating')
    case 'starting':
      return t('nodesWorkloads.sandboxes.status.starting')
    case 'stopping':
      return t('nodesWorkloads.sandboxes.status.stopping')
    case 'pending':
      return t('nodesWorkloads.sandboxes.status.pending')
    case 'failed':
      return t('nodesWorkloads.sandboxes.status.failed')
    case 'error':
      return t('nodesWorkloads.sandboxes.status.error')
    case 'paused':
      return t('nodesWorkloads.sandboxes.status.paused')
    case 'expired':
      return t('nodesWorkloads.sandboxes.status.expired')
    case 'destroyed':
      return t('nodesWorkloads.sandboxes.status.destroyed')
    default:
      return status
  }
}

/** Placeholder rows matching the loaded table, so the tab does not jump. */
export function NodeSandboxesSkeleton() {
  const { t } = useI18n()
  return (
    <Card
      role="status"
      aria-busy="true"
      aria-label={t('nodesWorkloads.sandboxes.loadingAriaLabel')}
    >
      <CardContent className="px-0 pb-0 pt-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-8 w-40" />
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>
                  {t('nodesWorkloads.sandboxes.table.sandbox')}
                </TableHead>
                <TableHead>
                  {t('nodesWorkloads.sandboxes.table.status')}
                </TableHead>
                <TableHead className="hidden md:table-cell">
                  {t('nodesWorkloads.sandboxes.table.kind')}
                </TableHead>
                <TableHead>
                  {t('nodesWorkloads.sandboxes.table.owner')}
                </TableHead>
                <TableHead className="hidden lg:table-cell">
                  {t('nodesWorkloads.sandboxes.table.image')}
                </TableHead>
                <TableHead className="hidden md:table-cell">
                  {t('nodesWorkloads.sandboxes.table.created')}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[0, 1, 2].map((row) => (
                <TableRow key={row} data-testid="node-sandbox-skeleton-row">
                  <TableCell>
                    <Skeleton className="h-4 w-28" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-5 w-16" />
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <Skeleton className="h-4 w-20" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-32" />
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <Skeleton className="h-4 w-40" />
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <Skeleton className="h-4 w-24" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}

/**
 * What the last eviction left behind: containers the node did not confirm
 * removing (with the command that removes each one) and sandboxes it could
 * not destroy. Rendered the same way for a full and a partial eviction.
 */
export function EvictionReportAlert({
  report,
  onDismiss,
}: {
  report: EvictionReport
  onDismiss: () => void
}) {
  const { t } = useI18n()
  const { destroyed, containersUnconfirmed, failed } = report
  return (
    <Alert
      variant={report.partial ? 'destructive' : 'default'}
      className="rounded-none border-x-0 border-t-0"
    >
      <AlertDescription className="space-y-3 text-sm">
        {report.partial && (
          <p>
            {destroyed.length > 0
              ? t(
                  'nodesWorkloads.sandboxes.evictionReport.partialSomeDestroyed',
                  { count: destroyed.length }
                )
              : t(
                  'nodesWorkloads.sandboxes.evictionReport.partialNoneDestroyed'
                )}
          </p>
        )}
        {report.partial &&
          !evictionReportHasDetails(report) &&
          report.detail && (
            <p className="whitespace-pre-wrap break-words">{report.detail}</p>
          )}
        {failed.length > 0 && (
          <div className="space-y-1">
            <p className="font-medium">
              {t('nodesWorkloads.sandboxes.evictionReport.failedHeading', {
                count: failed.length,
              })}
            </p>
            <ul className="space-y-0.5">
              {failed.map((f) => (
                <li key={f.sandbox_id} className="text-xs">
                  <span className="font-mono">{f.sandbox_id}</span>
                  {f.reason ? `: ${f.reason}` : ''}
                </li>
              ))}
            </ul>
          </div>
        )}
        {containersUnconfirmed.length > 0 && (
          <div className="space-y-2">
            <p>
              {t(
                'nodesWorkloads.sandboxes.evictionReport.unconfirmedDescription',
                { count: containersUnconfirmed.length }
              )}
            </p>
            <ul className="space-y-1">
              {containersUnconfirmed.map((c) => (
                <li key={c.sandbox_id} className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate rounded bg-muted px-2 py-1 font-mono text-xs text-foreground">
                      {c.cleanup_command}
                    </code>
                    <CopyButton
                      value={c.cleanup_command}
                      label={t(
                        'nodesWorkloads.sandboxes.evictionReport.copyCleanupCommand',
                        { sandboxId: c.sandbox_id }
                      )}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {c.sandbox_id}
                    {c.reason ? `: ${c.reason}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
        {report.partial && destroyed.length > 0 && (
          <p className="text-xs text-muted-foreground">
            {t('nodesWorkloads.sandboxes.evictionReport.destroyedLabel')}{' '}
            <span className="font-mono">{destroyed.join(', ')}</span>
          </p>
        )}
        <Button size="sm" variant="outline" onClick={onDismiss}>
          {t('nodesWorkloads.sandboxes.evictionReport.dismiss')}
        </Button>
      </AlertDescription>
    </Alert>
  )
}
