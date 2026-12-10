// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Presentational states for the Trigger Backup dialog's destination list:
 * loading, failed read, failed refresh over cached data, and a genuinely
 * empty list. Kept separate from the dialog (which renders inside a Radix
 * portal) so each state can be rendered and asserted on its own.
 */

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import { useI18n } from '@/i18n'
import { AlertCircle, AlertTriangle, HardDrive, RefreshCw } from 'lucide-react'
import { Link } from 'react-router'
import {
  DESTINATIONS_PERMISSION_EXPLANATION,
  DESTINATIONS_UNAVAILABLE_EXPLANATION,
  type DestinationFailure,
} from './trigger-backup-state'

/** Console route that creates an S3 source. */
export const CREATE_S3_SOURCE_PATH = '/backups/s3-sources/new'

/** Placeholder shaped like the destination and backup-type fields. */
export function DestinationsSkeleton() {
  const { t } = useI18n()
  return (
    <div
      role="status"
      className="space-y-4"
      aria-busy="true"
      aria-label={t('serviceBackup.destinations.loadingAriaLabel')}
    >
      <div className="space-y-2">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-3 w-3/4" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-3 w-2/3" />
      </div>
    </div>
  )
}

interface RetryProps {
  failure: DestinationFailure
  onRetry: () => void
  /** True while the retry triggered by `onRetry` is in flight. */
  isRetrying: boolean
}

function FailureDetails({ failure }: { failure: DestinationFailure }) {
  const { t } = useI18n()
  const explanation =
    failure.explanation === DESTINATIONS_PERMISSION_EXPLANATION
      ? t('serviceBackup.destinations.permissionExplanation')
      : failure.explanation === DESTINATIONS_UNAVAILABLE_EXPLANATION
        ? t('serviceBackup.destinations.unavailableExplanation')
        : failure.explanation
  return (
    <>
      {explanation ? <p>{explanation}</p> : null}
      {failure.detail ? (
        <p className="text-muted-foreground">
          {t('serviceBackup.destinations.serverResponse', {
            detail: failure.detail,
          })}
        </p>
      ) : null}
    </>
  )
}

function RetryButton({
  onRetry,
  isRetrying,
}: Pick<RetryProps, 'onRetry' | 'isRetrying'>) {
  const { t } = useI18n()
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={onRetry}
      disabled={isRetrying}
    >
      <RefreshCw
        className={isRetrying ? 'mr-2 h-4 w-4 animate-spin' : 'mr-2 h-4 w-4'}
      />
      {isRetrying
        ? t('serviceBackup.destinations.retrying')
        : t('common.retry')}
    </Button>
  )
}

/**
 * The list could not be read and nothing is cached. Deliberately offers no
 * "create a destination" link: the destinations may well exist.
 */
export function DestinationsLoadError({
  failure,
  onRetry,
  isRetrying,
}: RetryProps) {
  const { t } = useI18n()
  return (
    <Alert variant="destructive">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle className="leading-snug">
        {t('serviceBackup.destinations.loadFailed')}
      </AlertTitle>
      <AlertDescription className="space-y-3">
        <FailureDetails failure={failure} />
        <RetryButton onRetry={onRetry} isRetrying={isRetrying} />
      </AlertDescription>
    </Alert>
  )
}

/**
 * A refresh failed but the last loaded list is still shown. Non-blocking:
 * the form and the user's selection stay usable underneath it.
 */
export function DestinationsRefreshWarning({
  failure,
  onRetry,
  isRetrying,
}: RetryProps) {
  const { t } = useI18n()
  return (
    <Alert variant="warning">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle className="leading-snug">
        {t('serviceBackup.destinations.refreshFailed')}
      </AlertTitle>
      <AlertDescription className="space-y-3">
        <FailureDetails failure={failure} />
        <RetryButton onRetry={onRetry} isRetrying={isRetrying} />
      </AlertDescription>
    </Alert>
  )
}

/** The server successfully reported that no destination exists. */
export function NoDestinationsConfigured() {
  const { t } = useI18n()
  return (
    <div className="rounded-lg border bg-card text-card-foreground">
      <EmptyState
        size="compact"
        icon={HardDrive}
        title={t('serviceBackup.destinations.emptyTitle')}
        description={t('serviceBackup.destinations.emptyDescription')}
        action={
          <Button asChild>
            <Link to={CREATE_S3_SOURCE_PATH}>
              {t('serviceBackup.destinations.createS3Source')}
            </Link>
          </Button>
        }
      />
    </div>
  )
}

/**
 * The caller may start a backup but not list the destinations. Neutral, with
 * no retry: the refusal is about the role, and a retry cannot change it.
 */
export function DestinationsRestricted() {
  const { t } = useI18n()
  return (
    <p role="note" className="text-sm text-muted-foreground">
      {t('serviceBackup.destinations.restricted')}
    </p>
  )
}
