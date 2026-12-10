// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  deleteDomainDeliveryBinding,
  listDomainDeliveryBindings,
  type DomainDeliveryBindingResponse,
} from '@/api/client'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { ResponsivePagination } from '@/components/ui/responsive-pagination'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n, type TranslateFn } from '@/i18n'
import { cn } from '@/lib/utils'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { deliveryError, requireDeliveryData } from './delivery-errors'
import { deliveryPageCount } from './delivery-queries'

const BINDINGS_PAGE_SIZE = 20

function formatProfileSource(source: string, t: TranslateFn): string {
  switch (source) {
    case 'binding':
      return t('domainDelivery.profileSource.binding')
    case 'environment':
      return t('domainDelivery.profileSource.environment')
    case 'project':
      return t('domainDelivery.profileSource.project')
    default:
      return source.replace(/_/g, ' ')
  }
}

function formatBindingStatus(status: string, t: TranslateFn): string {
  switch (status) {
    case 'active':
      return t('domainDelivery.bindingStatus.active')
    case 'dns_configured':
      return t('domainDelivery.bindingStatus.dnsConfigured')
    case 'applying':
      return t('domainDelivery.bindingStatus.applying')
    case 'failed':
      return t('domainDelivery.bindingStatus.failed')
    case 'cleanup_failed':
      return t('domainDelivery.bindingStatus.cleanupFailed')
    case 'pending':
      return t('domainDelivery.bindingStatus.pending')
    default:
      return status.replace(/_/g, ' ')
  }
}

export function DomainDeliveryBindings({
  projectId,
  onConfigure,
}: {
  projectId: number
  onConfigure: (
    hostname: string,
    environmentId: number,
    binding?: DomainDeliveryBindingResponse
  ) => void
}) {
  const { t, formatDate } = useI18n()
  const client = useQueryClient()
  const [removing, setRemoving] =
    useState<DomainDeliveryBindingResponse | null>(null)
  const remove = useMutation({
    mutationFn: async (bindingId: number) => {
      const response = await deleteDomainDeliveryBinding({
        path: { project_id: projectId, binding_id: bindingId },
      })
      if (response.error) throw new Error(deliveryError(response.error, t))
    },
    onSuccess: () => {
      setRemoving(null)
      toast.success(t('domainDelivery.bindings.toastRemoved'))
    },
    onError: (error) => {
      toast.error(
        t('domainDelivery.bindings.toastRemoveError', {
          error: deliveryError(error, t),
        })
      )
    },
    onSettled: () =>
      client.invalidateQueries({ queryKey: ['delivery-bindings', projectId] }),
  })
  const [page, setPage] = useState(1)
  const listQuery = {
    page,
    page_size: BINDINGS_PAGE_SIZE,
    sort_by: 'created_at',
    sort_order: 'desc',
  }
  const bindings = useQuery({
    // Mutations invalidate ['delivery-bindings', projectId], which covers
    // every page of this project.
    queryKey: ['delivery-bindings', projectId, listQuery],
    queryFn: async () =>
      requireDeliveryData(
        await listDomainDeliveryBindings({
          path: { project_id: projectId },
          query: listQuery,
        }),
        t
      ),
    // Keep this project's rows on screen while another page loads, but never
    // show one project's bindings under another.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === projectId ? previous : undefined,
  })
  const total = bindings.data?.total ?? 0
  const totalPages = deliveryPageCount(total, BINDINGS_PAGE_SIZE)
  // Removing the last binding on the last page leaves it past the end: move
  // to the last page that still has rows rather than showing an empty one.
  if (bindings.data && !bindings.isPlaceholderData && page > totalPages)
    setPage(totalPages)
  const rows = bindings.data?.items ?? []
  const loadingRows = bindings.isPending || (total > 0 && rows.length === 0)
  return (
    <section aria-labelledby="delivery-bindings-title" className="space-y-3">
      <h3 id="delivery-bindings-title" className="font-semibold">
        {t('domainDelivery.bindings.title')}
      </h3>
      {bindings.isError && (
        <Alert variant="destructive">
          <AlertDescription>
            {deliveryError(bindings.error, t)}{' '}
            <Button variant="link" onClick={() => bindings.refetch()}>
              {t('common.retry')}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {loadingRows ? (
        <Skeleton className="h-24 w-full" />
      ) : rows.length > 0 ? (
        <ul
          className={cn(
            'divide-y rounded-lg border',
            bindings.isPlaceholderData && 'opacity-60 transition-opacity'
          )}
          aria-busy={bindings.isPlaceholderData}
        >
          {rows.map((binding) => (
            <li key={binding.id} className="space-y-3 p-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="min-w-0">
                  <p className="break-all font-medium">{binding.hostname}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {binding.delivery_profile_name} · {binding.origin_target}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t('domainDelivery.bindings.appliedFrom', {
                      source: formatProfileSource(binding.profile_source, t),
                    })}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t('domainDelivery.bindings.lastChanged')}{' '}
                    <time dateTime={binding.updated_at}>
                      {formatDate(binding.updated_at, 'dateTime')}
                    </time>
                  </p>
                  {binding.status === 'dns_configured' && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {t('domainDelivery.bindings.dnsConfiguredNote')}{' '}
                      <Link className="underline" to="/certificates">
                        {t('domainDelivery.bindings.manageOriginCerts')}
                      </Link>
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-3">
                  <Badge
                    variant={binding.last_error ? 'destructive' : 'secondary'}
                  >
                    {formatBindingStatus(binding.status, t)}
                  </Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onConfigure(
                        binding.hostname,
                        binding.environment_id,
                        binding
                      )
                    }
                  >
                    {binding.last_error
                      ? t('domainDelivery.bindings.reviewAndRetry')
                      : t('domainDelivery.bindings.changeSetup')}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={binding.status === 'applying'}
                    onClick={() => {
                      remove.reset()
                      setRemoving(binding)
                    }}
                  >
                    {t('domainDelivery.bindings.removeManagedDns')}
                  </Button>
                  {binding.status === 'dns_configured' && (
                    <Button size="sm" variant="ghost" asChild>
                      <a
                        href={`https://${binding.hostname}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t('domainDelivery.bindings.openHttps')}
                      </a>
                    </Button>
                  )}
                </div>
              </div>
              {binding.last_error && (
                <Alert variant="destructive">
                  <AlertDescription>{binding.last_error}</AlertDescription>
                </Alert>
              )}
            </li>
          ))}
        </ul>
      ) : bindings.data ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          {t('domainDelivery.bindings.empty')}
        </p>
      ) : null}
      {bindings.data && totalPages > 1 && (
        <ResponsivePagination
          page={page}
          pageSize={BINDINGS_PAGE_SIZE}
          total={total}
          totalPages={totalPages}
          onPageChange={setPage}
          ariaLabel={t('domainDelivery.bindings.paginationAria')}
        />
      )}
      <ConfirmDeleteDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null)
        }}
        resourceType={t('domainDelivery.bindings.removeDialog.resourceType')}
        resourceName={removing?.hostname ?? ''}
        verb={t('domainDelivery.bindings.removeDialog.verb')}
        confirmLabel={t('domainDelivery.bindings.removeDialog.confirmLabel')}
        consequences={removeConsequences(removing, t)}
        irreversible={false}
        isPending={remove.isPending}
        onConfirm={() => {
          if (removing) remove.mutate(removing.id)
        }}
      />
    </section>
  )
}

function removeConsequences(
  binding: DomainDeliveryBindingResponse | null,
  t: TranslateFn
): string {
  const base = t('domainDelivery.bindings.removeConsequences.base')
  if (binding?.provider_kind !== 'bunny') return base
  if (binding.bunny_hostname_owned) {
    return t('domainDelivery.bindings.removeConsequences.bunnyOwned', {
      base,
      hostname: binding.hostname,
    })
  }
  return t('domainDelivery.bindings.removeConsequences.bunnyExisting', {
    base,
    hostname: binding.hostname,
  })
}
