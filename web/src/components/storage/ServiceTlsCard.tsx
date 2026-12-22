// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Callout, Status } from '@webcasa/ds'
import { Download, Loader2, Lock } from 'lucide-react'
import { toast } from 'sonner'
import { getManagedCaCertificate } from '@/api/client'
import {
  getServiceTlsOptions,
  getServiceTlsQueryKey,
  updateServiceTlsMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  ServerTlsMode,
  ServiceTlsStatusResponse,
} from '@/api/client/types.gen'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { CopyButton } from '@/components/ui/copy-button'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorAlert } from '@/components/utils/ErrorAlert'
import { useI18n } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import {
  confirmCopy,
  containerTlsLine,
  memberTlsLabel,
  tlsClientExample,
  tlsModeOptions,
  tlsRefetchInterval,
  tlsVerdict,
} from '@/lib/service-tls'
import { cn } from '@/lib/utils'

export interface ServiceTlsViewProps {
  serviceName: string
  serviceType?: string
  status: ServiceTlsStatusResponse
  /** The mode being applied right now, if a change is in flight. */
  applyingMode?: ServerTlsMode | null
  downloading?: boolean
  onChooseMode: (mode: ServerTlsMode) => void
  onDownloadCa: () => void
}

/** What a managed database's TLS is set to and what it serves. Stateless. */
export function ServiceTlsView({
  serviceName,
  serviceType,
  status,
  applyingMode = null,
  downloading = false,
  onChooseMode,
  onDownloadCa,
}: ServiceTlsViewProps) {
  const { t, formatDate } = useI18n()
  const verdict = tlsVerdict(status, t)
  const example = tlsClientExample(serviceType)
  const busy = applyingMode !== null

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Status tone={verdict.tone} label={verdict.label} />
        <span className="text-sm text-muted-foreground" role="status">
          {status.supported
            ? containerTlsLine(status, t)
            : t('serviceTls.cannotOffer', { serviceName })}
        </span>
      </div>

      {!status.supported ? (
        <Callout tone="info" title={t('serviceTls.unsupportedTitle')}>
          {status.unsupported_reason ?? t('serviceTls.unsupportedFallback')}
        </Callout>
      ) : null}

      <div
        className="grid grid-cols-1 gap-3 md:grid-cols-3"
        role="group"
        aria-label={t('serviceTls.modeGroupLabel')}
      >
        {tlsModeOptions(status, t).map((option) => {
          const selected = status.mode === option.value
          const unavailable =
            option.unavailable ??
            (!status.supported && option.value !== 'off'
              ? t('serviceTls.optionUnavailable')
              : undefined)
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              disabled={busy || unavailable !== undefined}
              onClick={() => {
                if (!selected) onChooseMode(option.value)
              }}
              className={cn(
                'rounded-lg border p-4 text-left transition-colors hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-60',
                selected && 'border-primary bg-primary/5'
              )}
            >
              <div className="flex items-center gap-2 font-medium">
                {option.title}
                {applyingMode === option.value ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                ) : null}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {option.description}
              </p>
              {unavailable ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  {unavailable}
                </p>
              ) : null}
            </button>
          )
        })}
      </div>

      {status.members.length > 0 ? (
        <ul role="list" className="divide-y rounded-md border text-sm">
          {status.members.map((member) => (
            <li
              key={member.container_name}
              className="flex flex-col gap-1 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="font-mono text-xs [overflow-wrap:anywhere]">
                {member.container_name}
              </span>
              <span className="text-xs text-muted-foreground">
                {memberTlsLabel(member, t)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {status.mode === 'available' ? (
        <Callout tone="info" title={t('serviceTls.availableCallout.title')}>
          <p>
            {t('serviceTls.availableCallout.bodyPrefix')}{' '}
            <code>{example.requireParam}</code>
            {t('serviceTls.availableCallout.bodyMiddle')}{' '}
            <code>{example.verifyParam}</code>{' '}
            {t('serviceTls.availableCallout.bodySuffix')}
          </p>
          <code className="mt-2 block rounded bg-muted px-2 py-1 font-mono text-xs [overflow-wrap:anywhere]">
            {example.url}
          </code>
          <p className="mt-2">
            {t('serviceTls.availableCallout.linkedAppsNote')}
          </p>
        </Callout>
      ) : null}

      {status.certificate ? (
        <dl className="grid grid-cols-1 gap-3 text-sm md:grid-cols-2">
          <div className="space-y-0.5">
            <dt className="text-muted-foreground">
              {t('serviceTls.certificate.validUntil')}
            </dt>
            <dd>
              {formatDate(status.certificate.not_after, 'date') ||
                status.certificate.not_after}
            </dd>
          </div>
          <div className="space-y-0.5">
            <dt className="text-muted-foreground">
              {t('serviceTls.certificate.names')}
            </dt>
            <dd className="font-mono text-xs [overflow-wrap:anywhere]">
              {status.certificate.subject_alt_names.join(', ')}
            </dd>
          </div>
        </dl>
      ) : null}

      {status.certificate_authority ? (
        <div className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <p className="text-sm font-medium">{t('serviceTls.ca.title')}</p>
            <p className="text-xs text-muted-foreground">
              {t('serviceTls.ca.validUntilAndFingerprint', {
                date:
                  formatDate(status.certificate_authority.not_after, 'date') ||
                  status.certificate_authority.not_after,
              })}
            </p>
            <p className="font-mono text-xs [overflow-wrap:anywhere]">
              {status.certificate_authority.fingerprint_sha256}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <CopyButton
              value={status.certificate_authority.fingerprint_sha256}
              label={t('serviceTls.ca.copyFingerprint')}
              variant="outline"
              size="sm"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={downloading}
              onClick={onDownloadCa}
            >
              {downloading ? (
                <Loader2 className="h-4 w-4 animate-spin sm:mr-2" />
              ) : (
                <Download className="h-4 w-4 sm:mr-2" />
              )}
              <span className="max-sm:sr-only">
                {t('serviceTls.ca.downloadButton')}
              </span>
            </Button>
          </div>
        </div>
      ) : status.supported ? (
        <p className="text-sm text-muted-foreground">
          {t('serviceTls.ca.createdOnFirstEnable')}
        </p>
      ) : null}
    </div>
  )
}

function downloadPem(fileName: string, pem: string) {
  const url = URL.createObjectURL(
    new Blob([pem], { type: 'application/x-pem-file' })
  )
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

export interface ServiceTlsCardProps {
  serviceId: number
  serviceName: string
  serviceType?: string
  /** The service's lifecycle status; a change re-reads what TLS it serves. */
  serviceStatus?: string
  /** Backend-computed capability flag (`capabilities.supports_server_tls`). */
  supported?: boolean
  /** Backend-computed reason when TLS is unavailable for this service. */
  unsupportedReason?: string | null
}

/** A managed database's TLS setting, its certificate and the CA download. */
export function ServiceTlsCard(props: ServiceTlsCardProps) {
  if (props.supported === false) {
    if (!props.unsupportedReason) {
      return null
    }
    return <ServiceTlsUnavailableCard reason={props.unsupportedReason} />
  }
  return <ServiceTlsCardInner {...props} />
}

function ServiceTlsUnavailableCard({ reason }: { reason: string }) {
  const { t } = useI18n()
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lock className="h-4 w-4" />
          {t('serviceTls.cardTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Callout tone="info" title={t('serviceTls.unsupportedTitle')}>
          {reason}
        </Callout>
      </CardContent>
    </Card>
  )
}

function ServiceTlsCardInner({
  serviceId,
  serviceName,
  serviceType,
  serviceStatus,
}: ServiceTlsCardProps) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [confirmMode, setConfirmMode] = useState<ServerTlsMode | null>(null)
  const queryKey = getServiceTlsQueryKey({ path: { id: serviceId } })
  // When the database last started, stopped or changed TLS: the status is
  // re-read while it settles, for a bounded time after that.
  const [changedAt, setChangedAt] = useState(() => Date.now())
  const statusQuery = useQuery({
    ...getServiceTlsOptions({ path: { id: serviceId } }),
    refetchInterval: (query) =>
      tlsRefetchInterval(
        query.state.data,
        serviceStatus,
        Date.now() - changedAt
      ),
  })
  const seenStatus = useRef(serviceStatus)
  useEffect(() => {
    if (seenStatus.current === serviceStatus) return
    seenStatus.current = serviceStatus
    setChangedAt(Date.now())
    void queryClient.invalidateQueries({
      queryKey: getServiceTlsQueryKey({ path: { id: serviceId } }),
    })
  }, [serviceStatus, serviceId, queryClient])

  const update = useMutation({
    ...updateServiceTlsMutation(),
    onSuccess: (result) => {
      setChangedAt(Date.now())
      queryClient.setQueryData(queryKey, result.tls)
      void queryClient.invalidateQueries({ queryKey })
      toast.success(
        result.tls.mode === 'off'
          ? t('serviceTls.toast.turnedOff', { serviceName })
          : t('serviceTls.toast.enabled', { serviceName })
      )
    },
    onError: (error) => {
      void queryClient.invalidateQueries({ queryKey })
      toast.error(t('serviceTls.toast.changeFailed'), {
        description: problemDetail(
          error,
          t('serviceTls.toast.changeFailedFallback')
        ),
      })
    },
  })

  const download = useMutation({
    mutationFn: async () => {
      const { data } = await getManagedCaCertificate({
        path: { id: serviceId },
        throwOnError: true,
      })
      return data
    },
    onSuccess: (ca) => {
      downloadPem(ca.file_name, ca.certificate_pem)
      toast.success(t('serviceTls.toast.caDownloaded'), {
        description: ca.file_name,
      })
    },
    onError: (error) =>
      toast.error(t('serviceTls.toast.caDownloadFailed'), {
        description: problemDetail(
          error,
          t('serviceTls.toast.caDownloadFailedFallback')
        ),
      }),
  })

  const confirm = confirmMode
    ? confirmCopy(
        serviceName,
        confirmMode,
        statusQuery.data?.change_restarts_database ?? true,
        t
      )
    : null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lock className="h-4 w-4" />
          {t('serviceTls.cardTitle')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ConfirmDialog
          open={confirmMode !== null}
          onOpenChange={(open) => {
            if (!open) setConfirmMode(null)
          }}
          title={confirm?.title ?? ''}
          description={confirm?.description ?? ''}
          confirmLabel={confirm?.confirmLabel}
          destructive={confirmMode === 'off'}
          onConfirm={() => {
            if (confirmMode) {
              update.mutate({
                path: { id: serviceId },
                body: { mode: confirmMode },
              })
            }
            setConfirmMode(null)
          }}
        />
        {statusQuery.isPending ? (
          <div className="space-y-3" aria-busy="true">
            <Skeleton className="h-6 w-64" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : statusQuery.isError ? (
          <ErrorAlert
            title={t('serviceTls.error.loadTitle')}
            description={problemDetail(
              statusQuery.error,
              t('serviceTls.error.loadFallback')
            )}
            retry={() => statusQuery.refetch()}
            retrying={statusQuery.isFetching}
          />
        ) : (
          <ServiceTlsView
            serviceName={serviceName}
            serviceType={serviceType}
            status={statusQuery.data}
            applyingMode={update.isPending ? update.variables.body.mode : null}
            downloading={download.isPending}
            onChooseMode={setConfirmMode}
            onDownloadCa={() => download.mutate()}
          />
        )}
      </CardContent>
    </Card>
  )
}
