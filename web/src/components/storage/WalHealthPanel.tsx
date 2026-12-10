// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0
import { HighlightedCode } from '@/components/ui/code-block'

/**
 * Postgres WAL health surface on the service detail page.
 *
 * Shows disabled continuous archiving with a full-backup action, and one
 * row per WAL warning with guidance matched to the active SQL settings.
 */
import {
  formatBytes,
  getPostgresWalHealth,
  severityOf,
  type WalWarning,
} from '@/lib/wal-health'
import { getExternalServiceBackupCapabilityOptions } from '@/api/client/@tanstack/react-query.gen'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { CopyButton } from '@/components/ui/copy-button'
import { TimeAgo } from '@/components/utils/TimeAgo'
import { useI18n, type TranslateFn } from '@/i18n'
import { getErrorMessage } from '@/utils/errorHandling'
import { isRoleRefusal } from '@/lib/read-failure'
import { ROUTE_FAILURE_IGNORE } from '@/lib/route-query-failures'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, ShieldAlert } from 'lucide-react'
import { WalArchivingStatus } from './WalArchivingStatus'

interface Props {
  serviceId: number
  serviceType: string
  onUpgrade?: () => void
  onBackup?: () => void
  isImported?: boolean
}

export function WalHealthPanel({
  serviceId,
  serviceType,
  onUpgrade,
  onBackup,
  isImported = false,
}: Props) {
  const { t } = useI18n()
  // Only Postgres services produce WAL health snapshots. Bail out early so
  // we don't spam the API with 404s for Redis / Mongo / S3 services.
  const enabled = serviceType === 'postgres'

  const { data } = useQuery({
    queryKey: ['wal-health', serviceId],
    queryFn: () => getPostgresWalHealth(serviceId, t),
    enabled,
    refetchInterval: 60_000,
    staleTime: 55_000,
  })
  const backupCapability = useQuery({
    ...getExternalServiceBackupCapabilityOptions({ path: { id: serviceId } }),
    enabled,
    refetchInterval: 60_000,
    staleTime: 55_000,
    retry: false,
    // This panel explains a failed check itself, and stays quiet about a
    // refusal, so the shell must not report the same read a second time.
    meta: { routeFailure: ROUTE_FAILURE_IGNORE },
  })

  // The check is refused for a caller who may not use backups of this service
  // (for example a database not yet linked to one of their projects). Nothing
  // went wrong and a retry cannot change it, so only a real failure of the
  // check is shown as one.
  const checkFailed =
    backupCapability.isError && !isRoleRefusal(backupCapability.error)

  const snapshot = data?.wal_health ?? null
  const notChecked = data?.not_checked ?? null
  const incompatible = backupCapability.data?.cloud_backup_compatible === false
  // An image upgrade fixes only what an image can: the capability names the
  // image when it does. A service on a worker node gets none (its image
  // cannot be changed from here), so it never gets the upgrade action.
  const upgradeImage = backupCapability.data?.recommended_image ?? null
  const archivingDisabled = snapshot?.archive_mode === 'off' && !incompatible
  // Archiving is on: always show where it stands, not only once it breaks.
  const archivingOn = !!snapshot && snapshot.archive_mode !== 'off'
  if (
    (!snapshot || snapshot.warnings.length === 0) &&
    !archivingOn &&
    !notChecked &&
    !incompatible &&
    !archivingDisabled &&
    !checkFailed
  ) {
    return null
  }

  const hasCritical =
    snapshot?.warnings.some((w) => severityOf(w) === 'critical') ?? false

  return (
    <div className="space-y-3">
      {notChecked ? (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-medium">{t('walHealth.notChecked.title')}</p>
              {notChecked.checked_at ? (
                <p className="text-xs text-muted-foreground">
                  {t('walHealth.notChecked.lastTriedPrefix')}{' '}
                  <TimeAgo date={notChecked.checked_at} />
                </p>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {notChecked.reason}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t('walHealth.notChecked.note')}
            </p>
          </AlertDescription>
        </Alert>
      ) : null}
      {checkFailed ? (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription className="space-y-3">
            <div>
              <p className="font-medium">{t('walHealth.checkFailed.title')}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {getErrorMessage(
                  backupCapability.error,
                  t('walHealth.checkFailed.fallback')
                )}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void backupCapability.refetch()}
              disabled={backupCapability.isFetching}
            >
              {t('walHealth.checkFailed.retry')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {incompatible ? (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription className="space-y-3">
            <div>
              <p className="font-medium">
                {upgradeImage
                  ? t('walHealth.incompatible.needsWalG')
                  : t('walHealth.incompatible.unavailable')}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {backupCapability.data?.reason}
              </p>
              {backupCapability.data?.remediation ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {backupCapability.data.remediation}
                </p>
              ) : null}
            </div>
            {onUpgrade && upgradeImage ? (
              <Button size="sm" onClick={onUpgrade}>
                {t('walHealth.incompatible.upgradeButton')}
              </Button>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}
      {archivingDisabled ? (
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription className="space-y-3">
            <div>
              <p className="font-medium">
                {t('walHealth.archivingDisabled.title')}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {isImported
                  ? t('walHealth.archivingDisabled.importedBody')
                  : t('walHealth.archivingDisabled.managedBody')}
              </p>
            </div>
            {onBackup && !isImported ? (
              <Button size="sm" onClick={onBackup}>
                {t('walHealth.archivingDisabled.createBackupButton')}
              </Button>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}
      {snapshot && snapshot.warnings.length > 0 ? (
        <Alert variant={hasCritical ? 'destructive' : 'default'}>
          {hasCritical ? (
            <ShieldAlert className="h-4 w-4" />
          ) : (
            <AlertTriangle className="h-4 w-4" />
          )}
          <AlertDescription className="space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-medium">
                {hasCritical
                  ? t('walHealth.warnings.criticalTitle')
                  : t('walHealth.warnings.attentionTitle')}
              </p>
              <p className="text-xs text-muted-foreground">
                {t('walHealth.warnings.probedPrefix')}{' '}
                <TimeAgo date={snapshot.probed_at} />
              </p>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
              <span>
                <span className="font-medium text-foreground">
                  {formatBytes(snapshot.pg_wal_bytes)}
                </span>{' '}
                {t('walHealth.warnings.inPgWal')}
              </span>
              <span>
                max_wal_size:{' '}
                <span className="font-medium text-foreground">
                  {formatBytes(snapshot.max_wal_size_bytes)}
                </span>
              </span>
              <span>
                archive_mode:{' '}
                <span className="font-medium text-foreground">
                  {snapshot.archive_mode}
                </span>
              </span>
            </div>

            <ul className="space-y-2">
              {snapshot.warnings.map((w, idx) => (
                <WarningRow
                  key={`${w.kind}-${idx}`}
                  warning={w}
                  archiveCommand={snapshot.archive_command}
                />
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}
      {snapshot && archivingOn ? (
        <WalArchivingStatus serviceId={serviceId} snapshot={snapshot} />
      ) : null}
    </div>
  )
}

function WarningRow({
  warning,
  archiveCommand,
}: {
  warning: WalWarning
  archiveCommand?: string | null
}) {
  const { t } = useI18n()
  const { title, body, fix } = describeWarning(warning, t, archiveCommand)
  return (
    <li className="flex flex-col gap-1 border-t border-border/50 pt-2 first:border-t-0 first:pt-0">
      <p className="text-sm font-medium">{title}</p>
      {body ? <p className="text-xs opacity-80">{body}</p> : null}
      {fix ? (
        <div className="flex items-center gap-2">
          <HighlightedCode
            className="block flex-1 truncate rounded bg-background/60 px-2 py-1 font-mono text-[11px]"
            code={fix}
            language="bash"
          />
          <CopyButton value={fix} />
        </div>
      ) : null}
    </li>
  )
}

interface WarningView {
  title: string
  body?: string
  fix?: string
}

function describeWarning(
  w: WalWarning,
  t: TranslateFn,
  archiveCommand?: string | null
): WarningView {
  switch (w.kind) {
    case 'wal_bloat':
      return {
        title: t('walHealth.warning.walBloat.title', {
          ratio: w.ratio.toFixed(1),
        }),
        body: t('walHealth.warning.walBloat.body', {
          size: formatBytes(w.pg_wal_bytes),
          maxSize: formatBytes(w.max_wal_size_bytes),
        }),
      }
    case 'stale_slot':
      return {
        title: t('walHealth.warning.staleSlot.title', {
          slotName: w.slot_name,
          size: formatBytes(w.retained_bytes),
        }),
        body: w.active
          ? t('walHealth.warning.staleSlot.activeBody')
          : t('walHealth.warning.staleSlot.inactiveBody'),
        fix: `SELECT pg_drop_replication_slot('${w.slot_name}');`,
      }
    case 'archive_backlog':
      return {
        title: t('walHealth.warning.archiveBacklog.title', {
          count: w.ready_count,
        }),
        body: t('walHealth.warning.archiveBacklog.body'),
      }
    case 'archive_mode_without_command':
      return {
        title: archiveCommand?.trim()
          ? t('walHealth.warning.archiveModeWithoutCommand.discardingTitle')
          : t('walHealth.warning.archiveModeWithoutCommand.emptyTitle'),
        body: archiveCommand?.trim()
          ? t('walHealth.warning.archiveModeWithoutCommand.discardingBody')
          : t('walHealth.warning.archiveModeWithoutCommand.emptyBody'),
      }
    case 'archive_failing':
      return {
        title: w.last_failed_wal
          ? t('walHealth.warning.archiveFailing.segmentTitle', {
              segment: w.last_failed_wal,
            })
          : w.stalled_secs
            ? t('walHealth.warning.archiveFailing.stalledTitle', {
                minutes: Math.round(w.stalled_secs / 60),
              })
            : t('walHealth.warning.archiveFailing.genericTitle'),
        body:
          w.stalled_secs && !w.last_failed_wal
            ? t('walHealth.warning.archiveFailing.stalledBody')
            : w.last_archived_at
              ? t('walHealth.warning.archiveFailing.sinceLastBody')
              : t('walHealth.warning.archiveFailing.neverBody'),
      }
    case 'archive_stall_check_unavailable':
      return {
        title: t('walHealth.warning.stallCheckUnavailable.title'),
        body: t('walHealth.warning.stallCheckUnavailable.body'),
      }
    case 'wal_not_recycled':
      return {
        title: t('walHealth.warning.walNotRecycled.title', {
          hours: Math.round(w.oldest_age_secs / 3600),
        }),
        body: t('walHealth.warning.walNotRecycled.body'),
        fix: 'CHECKPOINT;',
      }
  }
}
