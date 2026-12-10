// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { ipDetailPath } from '@/lib/ip-detail'
import {
  getProxyLogByIdOptions,
  getProxyLogByRequestIdOptions,
} from '@/api/client/@tanstack/react-query.gen'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { ReadFailure } from '@/components/ui/read-failure'
import { useI18n, type TranslateFn } from '@/i18n'
import { isVerifiedNotFound } from '@/lib/read-failure'
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Link as RouterLink } from 'react-router'
import {
  Activity,
  AlertCircle,
  Bot,
  Clock,
  Code,
  FileText,
  Globe,
  HardDrive,
  Laptop,
  Link,
  MapPin,
  Monitor,
  Network,
  Server,
  ShieldCheck,
  Smartphone,
  Tablet,
  Zap,
} from 'lucide-react'

interface ProxyLogDetailProps {
  /**
   * request_id of the log row (list links navigate with it — it resolves
   * under both the TimescaleDB and ClickHouse backends), or a legacy
   * numeric serial id from an old deep-link.
   */
  logId: string
  /**
   * Event time of the log row, forwarded from the list link. Bounds the
   * backend's hypertable lookup; without it the lookup falls back to a
   * wider (slower) scan.
   */
  timestamp?: string
  /** Project scope required for non-administrator detail lookups. */
  projectId?: number
}

function formatBytes(bytes: number | null | undefined): string {
  if (!bytes) return '-'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

/** Placeholder the backend writes in place of a credential value. */
const REDACTED = '[REDACTED]'

interface HeaderListProps {
  title: string
  headers: { [key: string]: string } | null | undefined
}

/**
 * One side of the headers card.
 *
 * Renders the empty/absent state explicitly rather than collapsing to nothing:
 * "no headers stored for this request" and "this request had no headers" look
 * identical if you render neither, and the first one is a thing an operator
 * needs to be able to find out.
 */
function HeaderList({ title, headers }: HeaderListProps) {
  const { t } = useI18n()
  const entries = headers ? Object.entries(headers) : []

  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <FileText className="h-4 w-4 text-muted-foreground" />
        <p className="text-sm font-medium">{title}</p>
        {entries.length > 0 && (
          <Badge variant="secondary">{entries.length}</Badge>
        )}
      </div>

      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t('proxyLogDetail.headers.notCaptured')}
        </p>
      ) : (
        <div className="bg-muted rounded-md divide-y divide-border overflow-hidden">
          {entries.map(([name, value]) => (
            <div
              key={name}
              className="grid grid-cols-1 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)] gap-1 sm:gap-3 p-2 font-mono text-xs"
            >
              <span className="font-medium break-all">{name}</span>
              {value === REDACTED ? (
                <span className="text-muted-foreground italic">{REDACTED}</span>
              ) : (
                <span className="break-all">{value}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function getDeviceIcon(deviceType: string | null | undefined) {
  switch (deviceType?.toLowerCase()) {
    case 'mobile':
      return <Smartphone className="h-4 w-4" />
    case 'tablet':
      return <Tablet className="h-4 w-4" />
    case 'desktop':
      return <Monitor className="h-4 w-4" />
    default:
      return <Laptop className="h-4 w-4" />
  }
}

function formatDeviceType(
  deviceType: string | null | undefined,
  t: TranslateFn
): string {
  switch (deviceType?.toLowerCase()) {
    case 'mobile':
      return t('proxyLogDetail.device.mobile')
    case 'tablet':
      return t('proxyLogDetail.device.tablet')
    case 'desktop':
      return t('proxyLogDetail.device.desktop')
    default:
      return deviceType || '-'
  }
}

export function ProxyLogDetail({
  logId,
  timestamp,
  projectId,
}: ProxyLogDetailProps) {
  const { locale, t, formatDate } = useI18n()
  const isLegacyNumericId = /^\d+$/.test(logId)

  const byId = useQuery({
    ...getProxyLogByIdOptions({
      path: { id: parseInt(logId, 10) },
      query: { timestamp, project_id: projectId },
    }),
    enabled: isLegacyNumericId,
  })
  const byRequestId = useQuery({
    ...getProxyLogByRequestIdOptions({
      path: { request_id: logId },
      query: { timestamp, project_id: projectId },
    }),
    enabled: !isLegacyNumericId,
  })
  const activeQuery = isLegacyNumericId ? byId : byRequestId
  const { data: log, isLoading, error } = activeQuery

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  // Only a verified 404 proves the log row is gone. A failed or refused read
  // (5xx, network, 401/403) says nothing about it and must not claim so.
  if (error && isVerifiedNotFound(error)) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <AlertCircle className="h-12 w-12 text-destructive mb-4" />
          <h3 className="text-lg font-semibold">
            {t('proxyLogDetail.notFoundTitle')}
          </h3>
          <p className="text-sm text-muted-foreground">
            {t('proxyLogDetail.notFoundDescription')}
          </p>
        </CardContent>
      </Card>
    )
  }

  if (!log) {
    return (
      <ReadFailure
        resource={t('proxyLogDetail.resourceName')}
        error={error}
        onRetry={() => activeQuery.refetch()}
        retrying={activeQuery.isFetching}
      />
    )
  }

  const getStatusBadgeVariant = (statusCode: number) => {
    if (statusCode >= 200 && statusCode < 300) return 'default'
    if (statusCode >= 300 && statusCode < 400) return 'secondary'
    if (statusCode >= 400 && statusCode < 500) return 'destructive'
    if (statusCode >= 500) return 'destructive'
    return 'outline'
  }

  const getRoutingStatusBadge = (status: string) => {
    switch (status) {
      case 'routed':
        return (
          <Badge variant="default">
            {t('proxyLogDetail.routingStatus.routed')}
          </Badge>
        )
      case 'failed':
        return (
          <Badge variant="destructive">
            {t('proxyLogDetail.routingStatus.failed')}
          </Badge>
        )
      case 'not_found':
        return (
          <Badge variant="secondary">
            {t('proxyLogDetail.routingStatus.notFound')}
          </Badge>
        )
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <ReadFailure
          resource={t('proxyLogDetail.resourceName')}
          error={error}
          cached
          onRetry={() => activeQuery.refetch()}
          retrying={activeQuery.isFetching}
        />
      )}
      {/* Overview Card */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Network className="h-5 w-5" />
                {t('proxyLogDetail.overview.title')}
              </CardTitle>
              <CardDescription className="mt-2 font-mono text-xs">
                {t('proxyLogDetail.overview.requestId', { id: log.request_id })}
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Badge variant={getStatusBadgeVariant(log.status_code)}>
                {log.status_code}
              </Badge>
              {getRoutingStatusBadge(log.routing_status)}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center gap-3">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">
                  {t('proxyLogDetail.overview.timestamp')}
                </p>
                <p className="text-sm text-muted-foreground">
                  {locale === 'en'
                    ? format(new Date(log.timestamp), 'PPpp')
                    : formatDate(log.timestamp, 'dateTimeSeconds')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Zap className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">
                  {t('proxyLogDetail.overview.responseTime')}
                </p>
                <p className="text-sm text-muted-foreground">
                  {log.response_time_ms ? `${log.response_time_ms}ms` : '-'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Code className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">
                  {t('proxyLogDetail.overview.method')}
                </p>
                <p className="text-sm text-muted-foreground">{log.method}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Activity className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">
                  {t('proxyLogDetail.overview.requestSource')}
                </p>
                <Badge variant="secondary" className="capitalize">
                  {log.request_source}
                </Badge>
              </div>
            </div>
          </div>

          <Separator />

          <div>
            <div className="flex items-center gap-2 mb-2">
              <Globe className="h-4 w-4 text-muted-foreground" />
              <p className="text-sm font-medium">
                {t('proxyLogDetail.overview.url')}
              </p>
            </div>
            <div className="bg-muted rounded-md p-3 font-mono text-xs break-all">
              {log.host}
              {log.path}
              {log.query_string && (
                <span className="text-muted-foreground">
                  ?{log.query_string}
                </span>
              )}
            </div>
          </div>

          {log.referrer && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Link className="h-4 w-4 text-muted-foreground" />
                <p className="text-sm font-medium">
                  {t('proxyLogDetail.overview.referrer')}
                </p>
              </div>
              <div className="bg-muted rounded-md p-3 font-mono text-xs break-all">
                {log.referrer}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Routing Information */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Server className="h-5 w-5" />
              {t('proxyLogDetail.routing.title')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {log.project_id && (
              <div>
                <p className="text-sm font-medium">
                  {t('proxyLogDetail.routing.serviceId')}
                </p>
                <p className="text-sm text-muted-foreground">
                  {log.project_id}
                </p>
              </div>
            )}
            {log.environment_id && (
              <div>
                <p className="text-sm font-medium">
                  {t('proxyLogDetail.routing.environmentId')}
                </p>
                <p className="text-sm text-muted-foreground">
                  {log.environment_id}
                </p>
              </div>
            )}
            {log.deployment_id && (
              <div>
                <p className="text-sm font-medium">
                  {t('proxyLogDetail.routing.deploymentId')}
                </p>
                <p className="text-sm text-muted-foreground">
                  {log.deployment_id}
                </p>
              </div>
            )}
            {log.container_id && (
              <div>
                <p className="text-sm font-medium">
                  {t('proxyLogDetail.routing.containerId')}
                </p>
                <p className="text-sm text-muted-foreground font-mono text-xs">
                  {log.container_id}
                </p>
              </div>
            )}
            {log.upstream_host && (
              <div>
                <p className="text-sm font-medium">
                  {t('proxyLogDetail.routing.upstreamHost')}
                </p>
                <p className="text-sm text-muted-foreground font-mono text-xs">
                  {log.upstream_host}
                </p>
              </div>
            )}
            {log.cache_status && (
              <div>
                <p className="text-sm font-medium">
                  {t('proxyLogDetail.routing.cacheStatus')}
                </p>
                <Badge variant="outline">{log.cache_status}</Badge>
              </div>
            )}
            {log.is_system_request && (
              <div>
                <Badge variant="secondary">
                  {t('proxyLogDetail.routing.systemRequest')}
                </Badge>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HardDrive className="h-5 w-5" />
              {t('proxyLogDetail.performance.title')}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-sm font-medium">
                  {t('proxyLogDetail.performance.requestSize')}
                </p>
                <p className="text-sm text-muted-foreground">
                  {formatBytes(log.request_size_bytes)}
                </p>
              </div>
              <div>
                <p className="text-sm font-medium">
                  {t('proxyLogDetail.performance.responseSize')}
                </p>
                <p className="text-sm text-muted-foreground">
                  {formatBytes(log.response_size_bytes)}
                </p>
              </div>
            </div>
            <Separator />
            <div>
              <p className="text-sm font-medium mb-2">
                {t('proxyLogDetail.overview.responseTime')}
              </p>
              <div className="flex items-center gap-2">
                <div className="flex-1 bg-muted rounded-full h-2">
                  <div
                    className="bg-primary rounded-full h-2"
                    style={{
                      width: `${Math.min((log.response_time_ms || 0) / 10, 100)}%`,
                    }}
                  />
                </div>
                <span className="text-sm font-mono">
                  {log.response_time_ms ? `${log.response_time_ms}ms` : '-'}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Client Information */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Laptop className="h-5 w-5" />
            {t('proxyLogDetail.client.title')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <p className="text-sm font-medium">
                    {t('proxyLogDetail.client.ipAddress')}
                  </p>
                </div>
                {log.client_ip ? (
                  <RouterLink
                    to={ipDetailPath(log.client_ip)}
                    className="text-sm text-muted-foreground font-mono hover:text-primary underline"
                  >
                    {log.client_ip}
                  </RouterLink>
                ) : (
                  <p className="text-sm text-muted-foreground font-mono">-</p>
                )}
                {log.ip_geolocation_id && (
                  <Badge variant="outline" className="mt-1">
                    {t('proxyLogDetail.client.geolocationAvailable')}
                  </Badge>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  {getDeviceIcon(log.device_type)}
                  <p className="text-sm font-medium">
                    {t('proxyLogDetail.client.device')}
                  </p>
                </div>
                <p className="text-sm text-muted-foreground capitalize">
                  {formatDeviceType(log.device_type, t)}
                </p>
              </div>
              {log.operating_system && (
                <div>
                  <p className="text-sm font-medium">
                    {t('proxyLogDetail.client.operatingSystem')}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {log.operating_system}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-4">
              {log.browser && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Globe className="h-4 w-4 text-muted-foreground" />
                    <p className="text-sm font-medium">
                      {t('proxyLogDetail.client.browser')}
                    </p>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {log.browser}
                    {log.browser_version && ` ${log.browser_version}`}
                  </p>
                </div>
              )}
              {log.is_bot && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Bot className="h-4 w-4 text-muted-foreground" />
                    <p className="text-sm font-medium">
                      {t('proxyLogDetail.client.botDetection')}
                    </p>
                  </div>
                  <Badge variant="secondary">
                    {log.bot_name || t('proxyLogDetail.client.detectedAsBot')}
                  </Badge>
                </div>
              )}
            </div>
          </div>

          {log.user_agent && (
            <>
              <Separator className="my-4" />
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <p className="text-sm font-medium">
                    {t('proxyLogDetail.client.userAgent')}
                  </p>
                </div>
                <div className="bg-muted rounded-md p-3 font-mono text-xs break-all">
                  {log.user_agent}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Headers — always rendered: an operator needs to be able to tell
          "this request sent no headers" apart from "we don't store them". */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Network className="h-5 w-5" />
            {t('proxyLogDetail.headers.title')}
          </CardTitle>
          <CardDescription className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            {t('proxyLogDetail.headers.redactionNotice')}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <HeaderList
            title={t('proxyLogDetail.headers.requestHeaders')}
            headers={log.request_headers}
          />
          <HeaderList
            title={t('proxyLogDetail.headers.responseHeaders')}
            headers={log.response_headers}
          />
        </CardContent>
      </Card>

      {/* Error Information */}
      {log.error_message && (
        <Card className="border-destructive">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              {t('proxyLogDetail.error.title')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="bg-destructive/10 border border-destructive/20 rounded-md p-4">
              <p className="font-mono text-sm">{log.error_message}</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
