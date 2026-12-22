// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Wording and state for a managed database's server TLS (ADR 093), shared by
 * the service page's TLS card and its tests.
 */

import type { StatusTone } from '@webcasa/ds'
import type {
  ServerTlsMode,
  ServiceTlsMemberResponse,
  ServiceTlsStatusResponse,
} from '@/api/client/types.gen'
import { translate, type TranslateFn } from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

export interface TlsModeOption {
  value: ServerTlsMode
  title: string
  description: string
  /** Why the mode cannot be chosen yet, if it cannot. */
  unavailable?: string
}

/** The three modes, in the order the server's setting describes them. */
export const TLS_MODE_OPTIONS: TlsModeOption[] = [
  {
    value: 'off',
    title: 'Off',
    description: 'The database accepts only plaintext connections.',
  },
  {
    value: 'available',
    title: 'Available',
    description:
      'The database offers TLS. Clients that request it are encrypted; clients that do not still connect in plaintext.',
  },
  {
    value: 'required',
    title: 'Required',
    description: 'The database refuses connections that do not use TLS.',
    unavailable: 'Not supported yet: linked apps still connect in plaintext.',
  },
]

/** The modes as they apply to this service's topology. */
export function tlsModeOptions(
  status: ServiceTlsStatusResponse,
  t: TranslateFn = defaultT
): TlsModeOption[] {
  return [
    {
      value: 'off',
      title: t('serviceTls.mode.off.title'),
      description: status.change_restarts_database
        ? t('serviceTls.mode.off.description')
        : t('serviceTls.mode.off.clusterDescription'),
    },
    {
      value: 'available',
      title: t('serviceTls.mode.available.title'),
      description: t('serviceTls.mode.available.description'),
    },
    {
      value: 'required',
      title: t('serviceTls.mode.required.title'),
      description: t('serviceTls.mode.required.description'),
      unavailable: t('serviceTls.mode.required.unavailable'),
    },
  ]
}

/** Example client connection string that verifies the server certificate. */
export const VERIFY_FULL_EXAMPLE =
  'postgresql://user:password@host:5432/db?sslmode=verify-full&sslrootcert=temps-managed-services-ca.pem'

/** Engine-appropriate TLS verification flags and example connection string. */
export function tlsClientExample(serviceType?: string): {
  requireParam: string
  verifyParam: string
  url: string
} {
  if (serviceType === 'wodenbase') {
    return {
      requireParam: 'ssl-mode=REQUIRED',
      verifyParam: 'ssl-mode=VERIFY_IDENTITY',
      url: 'mysql://user:password@host:8738/db?ssl-mode=VERIFY_IDENTITY&ssl-ca=temps-managed-services-ca.pem',
    }
  }
  if (serviceType === 'mariadb' || serviceType === 'mysql') {
    return {
      requireParam: 'ssl-mode=REQUIRED',
      verifyParam: 'ssl-mode=VERIFY_IDENTITY',
      url: 'mysql://user:password@host:3306/db?ssl-mode=VERIFY_IDENTITY&ssl-ca=temps-managed-services-ca.pem',
    }
  }
  return {
    requireParam: 'sslmode=require',
    verifyParam: 'sslmode=verify-full',
    url: VERIFY_FULL_EXAMPLE,
  }
}

type TlsVerdictKind =
  | 'not_supported'
  | 'restart_pending'
  | 'not_on_every_node'
  | 'off'
  | 'unknown'
  | 'not_active'
  | 'required'
  | 'available'

function tlsVerdictKind(status: ServiceTlsStatusResponse): TlsVerdictKind {
  if (!status.supported) return 'not_supported'
  if (status.pending_restart) {
    return status.change_restarts_database
      ? 'restart_pending'
      : 'not_on_every_node'
  }
  if (status.mode === 'off') return 'off'
  // A cluster reports per data node; its own `active` is never set.
  const served = status.change_restarts_database
    ? [status.active]
    : status.members.map((m) => m.active)
  if (
    served.length === 0 ||
    served.some((a) => a === null || a === undefined)
  ) {
    // Stopped, unreachable or not inspected: never shown as healthy.
    return 'unknown'
  }
  if (served.includes(false)) return 'not_active'
  return status.mode === 'required' ? 'required' : 'available'
}

/** The one-word answer to "is this database's TLS what was asked for?". */
export function tlsVerdict(
  status: ServiceTlsStatusResponse,
  t: TranslateFn = defaultT
): {
  tone: StatusTone
  label: string
} {
  switch (tlsVerdictKind(status)) {
    case 'not_supported':
      return { tone: 'idle', label: t('serviceTls.verdict.notSupported') }
    case 'restart_pending':
      return { tone: 'warn', label: t('serviceTls.verdict.restartPending') }
    case 'not_on_every_node':
      return { tone: 'warn', label: t('serviceTls.verdict.notOnEveryNode') }
    case 'off':
      return { tone: 'idle', label: t('serviceTls.verdict.off') }
    case 'unknown':
      return { tone: 'idle', label: t('serviceTls.verdict.unknown') }
    case 'not_active':
      return { tone: 'warn', label: t('serviceTls.verdict.notActive') }
    case 'required':
      return { tone: 'ok', label: t('serviceTls.verdict.required') }
    case 'available':
      return { tone: 'ok', label: t('serviceTls.verdict.available') }
  }
}

/** How often the TLS status is re-read while it is still settling. */
export const TLS_SETTLE_POLL_MS = 10_000

/**
 * How long after a lifecycle or TLS change the status keeps being re-read.
 * Covers the server's background retries for data nodes still being
 * created (40 attempts, 15 s apart).
 */
export const TLS_SETTLE_WINDOW_MS = 11 * 60_000

/**
 * Whether to re-read the TLS status, for TanStack Query's
 * `refetchInterval`: only while the database runs (or is starting), what it
 * serves is not yet what was asked for or not yet known, and the change is
 * recent. Reading the status inspects every data node, so it never polls
 * without end.
 */
export function tlsRefetchInterval(
  status: ServiceTlsStatusResponse | undefined,
  serviceStatus: string | undefined,
  msSinceChange: number
): number | false {
  if (!status || !status.supported) return false
  if (serviceStatus !== 'running' && serviceStatus !== 'starting') return false
  if (msSinceChange > TLS_SETTLE_WINDOW_MS) return false
  const unsettled =
    status.pending_restart ||
    tlsVerdictKind(status) === 'unknown' ||
    status.members.some((m) => m.pending)
  return unsettled ? TLS_SETTLE_POLL_MS : false
}

/** Plain-language state of a cluster's data nodes against the setting. */
export function clusterTlsLine(
  status: ServiceTlsStatusResponse,
  t: TranslateFn = defaultT
): string {
  const members = status.members
  if (members.length === 0) return t('serviceTls.cluster.noDataNodes')
  const managed = members.filter((m) => m.active === true).length
  const unknown = members.filter(
    (m) => m.active === null || m.active === undefined
  ).length
  const total = members.length
  const parts = [
    status.mode === 'off'
      ? total === 1
        ? t('serviceTls.cluster.selfSignedOne', {
            active: total - managed - unknown,
            total,
          })
        : t('serviceTls.cluster.selfSignedOther', {
            active: total - managed - unknown,
            total,
          })
      : total === 1
        ? t('serviceTls.cluster.managedOne', { managed, total })
        : t('serviceTls.cluster.managedOther', { managed, total }),
  ]
  if (unknown > 0) {
    parts.push(t('serviceTls.cluster.unknownCount', { count: unknown }))
  }
  if (status.pending_restart) {
    parts.push(t('serviceTls.cluster.pendingRestart'))
  }
  return parts.reduce((acc, part) =>
    t('serviceTls.cluster.join', { acc, part })
  )
}

/** Plain-language state of the running container against the setting. */
export function containerTlsLine(
  status: ServiceTlsStatusResponse,
  t: TranslateFn = defaultT
): string {
  if (!status.change_restarts_database) return clusterTlsLine(status, t)
  if (status.active === null || status.active === undefined) {
    return t('serviceTls.container.notFound')
  }
  if (status.pending_restart) {
    return status.active
      ? t('serviceTls.container.pendingOff')
      : t('serviceTls.container.pendingOn')
  }
  return status.active
    ? t('serviceTls.container.active')
    : t('serviceTls.container.inactive')
}

/** One data node's TLS state, in words. */
export function memberTlsLabel(
  member: ServiceTlsMemberResponse,
  t: TranslateFn = defaultT
): string {
  if (member.active === null || member.active === undefined) {
    return member.detail
      ? t('serviceTls.member.unknownWithDetail', { detail: member.detail })
      : t('serviceTls.member.unknown')
  }
  const what = member.active
    ? t('serviceTls.member.managed')
    : member.self_signed
      ? t('serviceTls.member.selfSigned')
      : t('serviceTls.member.noTls')
  return member.pending
    ? t('serviceTls.member.pendingSuffix', { status: what })
    : what
}

export function confirmCopy(
  serviceName: string,
  mode: ServerTlsMode,
  restartsDatabase: boolean,
  t: TranslateFn = defaultT
) {
  const how = restartsDatabase
    ? t('serviceTls.confirm.howRestart')
    : t('serviceTls.confirm.howInPlace')
  return mode === 'off'
    ? {
        title: restartsDatabase
          ? t('serviceTls.confirm.offRestartTitle', { serviceName })
          : t('serviceTls.confirm.offInPlaceTitle', { serviceName }),
        description: restartsDatabase
          ? t('serviceTls.confirm.offRestartDescription', { how })
          : t('serviceTls.confirm.offInPlaceDescription', { how }),
        confirmLabel: restartsDatabase
          ? t('serviceTls.confirm.offRestartButton')
          : t('serviceTls.confirm.offInPlaceButton'),
      }
    : {
        title: t('serviceTls.confirm.onTitle', { serviceName }),
        description: t('serviceTls.confirm.onDescription', { how }),
        confirmLabel: t('serviceTls.confirm.onButton'),
      }
}
