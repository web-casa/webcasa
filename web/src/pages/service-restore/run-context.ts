// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type {
  RestoreRunSourceBackup,
  RestoreRunView,
} from '@/api/client/types.gen'
import { translate, type TranslateFn } from '@/i18n'
import { isActiveRunStatus, type RunTrackingView } from './restore-state'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

// What the running-restore panel says about a run beyond its phase list:
// which backup it reads, and whether it can still be cancelled.

export const RESTORE_NOT_CANCELLABLE_TYPE =
  'https://web.casa/probs/restore-not-cancellable'
const LEGACY_RESTORE_NOT_CANCELLABLE_TYPE =
  'https://temps.sh/probs/restore-not-cancellable'
export const RESTORE_NOT_ACTIVE_TYPE =
  'https://web.casa/probs/restore-not-active'
const LEGACY_RESTORE_NOT_ACTIVE_TYPE =
  'https://temps.sh/probs/restore-not-active'

/**
 * `available`: the server would accept a cancellation now. `release`: the
 * run's outcome on its worker node is unknown, and cancelling it releases the
 * database while it may be partially restored. `past_safe_point`: the run is
 * active but stopping it is no longer safe (or was already requested).
 * `none`: nothing to cancel (finished, or its status is not currently known).
 *
 * The server decides (`cancellable` on the run): an in-place restore stays
 * cancellable while it prepares and downloads the backup, a restore into a
 * new service until that service is registered, and a worker restore whose
 * outcome is unknown can be released. The console never re-derives those
 * phases; it only words the one that releases data differently.
 */
export type CancelAvailability =
  'available' | 'release' | 'past_safe_point' | 'none'

/** The phase of a worker restore whose outcome Temps cannot establish. */
export const OUTCOME_UNKNOWN_PHASE = 'outcome_unknown'

export function cancelAvailability(view: RunTrackingView): CancelAvailability {
  if (view.kind !== 'tracking') return 'none'
  if (!isActiveRunStatus(view.run.status)) return 'none'
  if (!view.run.cancellable) return 'past_safe_point'
  return view.run.phase === OUTCOME_UNKNOWN_PHASE ? 'release' : 'available'
}

/** Why an active run cannot be cancelled, in the server's words when it gave them. */
export function notCancellableReason(
  run: Pick<RestoreRunView, 'not_cancellable_reason'>,
  t: TranslateFn = defaultT
): string {
  return (
    run.not_cancellable_reason?.trim() ||
    t('restoreTracking.cancel.defaultNotCancellable')
  )
}

export interface CancelRefusalCopy {
  level: 'info' | 'error'
  title: string
  description: string
}

/** What to tell the operator when the server refuses a cancellation. */
export function cancelRefusal(
  error: unknown,
  t: TranslateFn = defaultT
): CancelRefusalCopy {
  const problem = (error && typeof error === 'object' ? error : {}) as {
    type?: unknown
    detail?: unknown
    message?: unknown
  }
  const detail =
    typeof problem.detail === 'string'
      ? problem.detail
      : typeof problem.message === 'string'
        ? problem.message
        : undefined
  if (
    problem.type === RESTORE_NOT_CANCELLABLE_TYPE ||
    problem.type === LEGACY_RESTORE_NOT_CANCELLABLE_TYPE
  ) {
    return {
      level: 'info',
      title: t('restoreTracking.cancel.refusalNotCancellableTitle'),
      description:
        detail ?? t('restoreTracking.cancel.refusalNotCancellableDescription'),
    }
  }
  if (
    problem.type === RESTORE_NOT_ACTIVE_TYPE ||
    problem.type === LEGACY_RESTORE_NOT_ACTIVE_TYPE
  ) {
    return {
      level: 'info',
      title: t('restoreTracking.cancel.refusalNotActiveTitle'),
      description:
        detail ?? t('restoreTracking.cancel.refusalNotActiveDescription'),
    }
  }
  return {
    level: 'error',
    title: t('restoreTracking.cancel.refusalFallbackTitle'),
    description:
      detail ?? t('restoreTracking.cancel.refusalFallbackDescription'),
  }
}

export interface SourceBackupSummary {
  /** Short name for the backup. */
  label: string
  /** Console page of the backup, when it still exists there. */
  href: string | null
  /** Why there is no link, or other context worth a second line. */
  note: string | null
  /** When the backup was taken (ISO 8601), when known. */
  takenAt: string | null
}

/** How to show and link the backup a run restores from. */
export function sourceBackupSummary(
  run: Pick<RestoreRunView, 'source_backup'>,
  t: TranslateFn = defaultT
): SourceBackupSummary {
  const backup: RestoreRunSourceBackup | undefined = run.source_backup
  const takenAt = backup?.taken_at ?? null
  if (backup?.backup_id && backup.s3_source_id != null) {
    return {
      label: t('restoreTracking.sourceBackup.shortLabel', {
        id: backup.backup_id.slice(0, 8),
      }),
      href: `/backups/s3-sources/${backup.s3_source_id}/backups/${encodeURIComponent(backup.backup_id)}`,
      note: null,
      takenAt,
    }
  }
  if (backup?.id != null) {
    return {
      label: t('restoreTracking.sourceBackup.numericLabel', { id: backup.id }),
      href: null,
      note: t('restoreTracking.sourceBackup.deletedNote'),
      takenAt,
    }
  }
  if (backup?.location) {
    return {
      label: backup.location,
      href: null,
      note: t('restoreTracking.sourceBackup.untrackedNote'),
      takenAt,
    }
  }
  return {
    label: t('restoreTracking.sourceBackup.unknownLabel'),
    href: null,
    note: null,
    takenAt,
  }
}

export interface ActiveRestoreCopy {
  /** `warning` while this database's own data is being replaced. */
  tone: 'warning' | 'info'
  title: string
  description: string
}

/** What a database's page says while a restore involving it is running. */
export function activeRestoreCopy(
  run: Pick<RestoreRunView, 'mode' | 'phase' | 'target_service_name'>,
  phaseLabel: string,
  t: TranslateFn = defaultT
): ActiveRestoreCopy {
  const newService = run.target_service_name?.trim()
  if (newService) {
    return {
      tone: 'info',
      title: t('restoreBanner.newServiceTitle', { name: newService }),
      description: t('restoreBanner.newServiceDescription', {
        phase: phaseLabel,
      }),
    }
  }
  return {
    tone: 'warning',
    title: t('restoreBanner.inPlaceTitle'),
    description: t('restoreBanner.inPlaceDescription', { phase: phaseLabel }),
  }
}
