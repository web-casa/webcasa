// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  clusterNetworkGetOptions,
  clusterNetworkUpdateMutation,
} from '@/api/client/@tanstack/react-query.gen'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef } from 'react'
import { AlertTriangle, LockKeyhole, Network } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { useI18n } from '@/i18n'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { CopyButton } from '@/components/ui/copy-button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ReadFailure } from '@/components/ui/read-failure'
import { Skeleton } from '@/components/ui/skeleton'
import { useClusterNetwork } from '@/hooks/useClusterNetwork'
import { useSensitiveActionVerification } from '@/hooks/useSensitiveActionVerification'
import { problemDetail } from '@/lib/api-problem'
import { buildMultiNodeSetupCommand } from '@/lib/cluster-network-command'
import {
  createClusterNetworkFormSchema,
  type ClusterNetworkFormValues,
  type ClusterNetworkStatus,
} from '@/lib/cluster-network'
import { isForbiddenRead } from '@/lib/read-failure'
import { ClusterNetworkIdSection } from '@/components/nodes/NetworkIdAction'

/**
 * Settings -> Worker Nodes -> Cluster network (ADR 056): the compute pool
 * every node takes its overlay subnet from, changeable here while no node
 * uses it, and the control plane's own overlay failure when there is one.
 */
export function ClusterNetworkCard() {
  const { t } = useI18n()
  const { data, isLoading, error, refetch, isFetching } = useClusterNetwork()

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Network className="h-5 w-5" />
          {t('settingsShared.clusterNetwork.title')}
        </CardTitle>
        <CardDescription>
          {t('settingsShared.clusterNetwork.description')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : error || !data ? (
          <ReadFailure
            resource={t('settingsShared.clusterNetwork.title')}
            error={error}
            onRetry={isForbiddenRead(error) ? undefined : () => void refetch()}
            retrying={isFetching}
          />
        ) : (
          <ClusterNetworkForm
            key={`${data.compute_pool_cidr}/${data.subnet_prefix_len}`}
            status={data}
          />
        )}
      </CardContent>
    </Card>
  )
}

export function ClusterNetworkForm({
  status,
  onSaved,
}: {
  status: ClusterNetworkStatus
  /** Called after the pool is saved. */
  onSaved?: () => void
}) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const schema = useMemo(() => createClusterNetworkFormSchema(t), [t])
  const resolver = useMemo(() => zodResolver(schema), [schema])
  const form = useForm<ClusterNetworkFormValues>({
    resolver,
    mode: 'onChange',
    defaultValues: {
      poolCidr: status.compute_pool_cidr,
      nodePrefix: String(status.subnet_prefix_len),
    },
  })
  const [poolCidr, nodePrefix] = useWatch({
    control: form.control,
    name: ['poolCidr', 'nodePrefix'],
  })
  const { handleSensitiveActionError, verificationDialog } =
    useSensitiveActionVerification()

  const update = useMutation({
    ...clusterNetworkUpdateMutation(),
    onSuccess: (answer) => {
      queryClient.setQueryData(
        clusterNetworkGetOptions().queryKey,
        answer.status
      )
      const moved = answer.reassigned
        .map((node) => `${node.node_name} ${node.from} → ${node.to}`)
        .join(', ')
      toast.success(
        t('settingsShared.clusterNetwork.toastUpdatedTitle', {
          cidr: answer.status.compute_pool_cidr,
        }),
        {
          description: moved
            ? t('settingsShared.clusterNetwork.toastMovedDescription', {
                moved,
              })
            : undefined,
        }
      )
      onSaved?.()
    },
    onError: (failure, variables) => {
      if (handleSensitiveActionError(failure, () => update.mutate(variables)))
        return
    },
  })

  const unchanged =
    poolCidr.trim() === status.compute_pool_cidr &&
    nodePrefix.trim() === String(status.subnet_prefix_len)
  const { errors } = form.formState
  const hasClientErrors = Boolean(errors.poolCidr || errors.nodePrefix)
  const hasClientErrorsRef = useRef(false)
  useEffect(() => {
    hasClientErrorsRef.current = hasClientErrors
  }, [hasClientErrors])

  const { trigger } = form
  useEffect(() => {
    if (hasClientErrorsRef.current) {
      void trigger()
    }
  }, [schema, trigger])

  const inputError = unchanged
    ? null
    : (errors.poolCidr?.message ?? errors.nodePrefix?.message ?? null)
  const locked = !status.can_change
  const setupFailure = status.control_plane.setup_failure

  return (
    <div className="space-y-4">
      {setupFailure && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>
            {t('settingsShared.clusterNetwork.controlPlaneUnavailable')}
          </AlertTitle>
          <AlertDescription className="break-words">
            {setupFailure}
          </AlertDescription>
        </Alert>
      )}

      <form
        className="space-y-4"
        onSubmit={form.handleSubmit((values) => {
          if (locked || unchanged) return
          update.mutate({
            body: {
              compute_pool_cidr: values.poolCidr.trim(),
              subnet_prefix_len: Number(values.nodePrefix),
            },
          })
        })}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="cluster-compute-pool">
              {t('settingsShared.clusterNetwork.poolCidrLabel')}
            </Label>
            <Input
              id="cluster-compute-pool"
              {...form.register('poolCidr', { deps: ['nodePrefix'] })}
              disabled={locked || update.isPending}
              spellCheck={false}
              className="font-mono"
              aria-invalid={!unchanged && !!errors.poolCidr}
              aria-describedby="cluster-compute-pool-help"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cluster-node-prefix">
              {t('settingsShared.clusterNetwork.nodePrefixLabel')}
            </Label>
            <Input
              id="cluster-node-prefix"
              {...form.register('nodePrefix')}
              disabled={locked || update.isPending}
              inputMode="numeric"
              className="font-mono"
              aria-invalid={!unchanged && !!errors.nodePrefix}
              aria-describedby="cluster-compute-pool-help"
            />
          </div>
        </div>

        <p
          id="cluster-compute-pool-help"
          className={
            inputError
              ? 'text-xs text-destructive'
              : 'text-xs text-muted-foreground'
          }
        >
          {inputError ??
            t('settingsShared.clusterNetwork.poolHelp', {
              meshPool: status.mesh_pool_cidr,
              defaultPool: status.default_compute_pool_cidr,
            })}
        </p>

        {update.error && !update.isPending && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>
              {t('settingsShared.clusterNetwork.poolNotChangedTitle')}
            </AlertTitle>
            <AlertDescription className="break-words">
              {problemDetail(
                update.error,
                t('settingsShared.clusterNetwork.serverRefusedFallback')
              )}
            </AlertDescription>
          </Alert>
        )}

        {locked ? (
          <div className="flex gap-2 rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
            <LockKeyhole className="h-4 w-4 shrink-0" />
            <div className="space-y-1">
              <p>{t('settingsShared.clusterNetwork.lockedDescription')}</p>
              <ul className="list-disc pl-4">
                {status.change_blocked_by.map((reason) => (
                  <li key={reason} className="break-words">
                    {reason}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground max-w-prose">
              {t('settingsShared.clusterNetwork.unlockedDescription')}
            </p>
            <Button
              type="submit"
              size="sm"
              disabled={unchanged || inputError !== null || update.isPending}
            >
              {update.isPending
                ? t('settingsShared.clusterNetwork.saving')
                : t('settingsShared.clusterNetwork.changePool')}
            </Button>
          </div>
        )}
      </form>

      {!locked && !unchanged && form.formState.isValid && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>{t('settingsShared.clusterNetwork.orOnHost')}</span>
          <code className="min-w-0 truncate">
            {buildMultiNodeSetupCommand(poolCidr.trim(), nodePrefix.trim())}
          </code>
          <CopyButton
            minimal
            value={buildMultiNodeSetupCommand(
              poolCidr.trim(),
              nodePrefix.trim()
            )}
            label={t('settingsShared.clusterNetwork.copySetupCommand')}
          />
        </div>
      )}
      <ClusterNetworkIdSection status={status} />
      {verificationDialog}
    </div>
  )
}
