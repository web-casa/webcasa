// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { HostFacts } from '@/api/client/types.gen'
import { translate, type TranslateFn } from '@/i18n'
import { formatBytes } from './onboarding'

const defaultT: TranslateFn = (key, vars) => translate('en', key, vars)

export interface FactRow {
  label: string
  value: string
  note?: string
  tone?: 'ok' | 'warning' | 'error'
}

/** Ports 80/443 currently held by a process other than Web.Casa. */
export function busyPorts(facts: HostFacts): number[] {
  return facts.ports.filter((p) => p.holder === 'other').map((p) => p.port)
}

/** Rows for what the server read about its machine; nothing to fill in. */
export function hostRows(
  facts: HostFacts,
  t: TranslateFn = defaultT
): FactRow[] {
  const rows: FactRow[] = [
    {
      label: t('welcome.host.processorLabel'),
      value:
        facts.cpu_cores === 1
          ? t('welcome.host.coresOne', { count: facts.cpu_cores })
          : t('welcome.host.coresOther', { count: facts.cpu_cores }),
    },
    {
      label: t('welcome.host.memoryLabel'),
      value: t('welcome.host.memoryValue', {
        total: formatBytes(facts.memory.total_bytes),
        available: formatBytes(facts.memory.available_bytes),
      }),
      ...(facts.memory.total_bytes < 2 * 1024 ** 3
        ? {
            note: t('welcome.host.memoryLowNote'),
            tone: 'warning' as const,
          }
        : {}),
    },
  ]
  rows.push(
    facts.disk
      ? {
          label: t('welcome.host.diskLabel'),
          value: t('welcome.host.diskValue', {
            total: formatBytes(facts.disk.total_bytes),
            free: formatBytes(facts.disk.available_bytes),
            mount: facts.disk.mount_point,
          }),
        }
      : {
          label: t('welcome.host.diskLabel'),
          value: t('welcome.host.diskUnknown'),
          note: t('welcome.host.diskUnknownNote'),
        }
  )
  const localWorkloadsDisabled = facts.local_workloads_enabled === false
  rows.push(
    facts.docker.running
      ? {
          label: t('welcome.host.dockerLabel'),
          value: t('welcome.host.dockerRunning', {
            version:
              facts.docker.version ?? t('welcome.host.dockerVersionUnknown'),
          }),
        }
      : localWorkloadsDisabled
        ? {
            label: t('welcome.host.dockerLabel'),
            value: t('welcome.host.dockerNotRequired'),
            note: t('welcome.host.dockerControlPlaneNote'),
            tone: 'ok',
          }
        : {
            label: t('welcome.host.dockerLabel'),
            value: t('welcome.host.dockerNotReachable'),
            note: facts.docker.error ?? t('welcome.host.dockerStartNote'),
            tone: 'error',
          }
  )
  const busy = busyPorts(facts)
  const tlsDisabled = facts.tls_listener_enabled === false
  rows.push(
    busy.length
      ? {
          label: t('welcome.host.portsLabel'),
          value: t('welcome.host.portsInUse', {
            ports: busy.join(t('welcome.host.portsJoiner')),
          }),
          note: tlsDisabled
            ? `${t('welcome.host.portsInUseNote')} ${t('welcome.host.portsRowTlsDisabledShort')}`
            : t('welcome.host.portsInUseNote'),
          tone: 'warning',
        }
      : tlsDisabled
        ? {
            label: t('welcome.host.portsLabel'),
            value: t('welcome.host.portsFreeNoTls'),
            note: t('welcome.host.portsRowTlsDisabledShort'),
            tone: 'warning',
          }
        : {
            label: t('welcome.host.portsLabel'),
            value: facts.ports.every((p) => p.holder === 'temps')
              ? t('welcome.host.portsServedByTemps')
              : t('welcome.host.portsFree'),
          }
  )
  rows.push({
    label: t('welcome.host.internetLabel'),
    value: facts.public_ip ?? t('welcome.host.noPublicAddress'),
    note: facts.inbound.note,
  })
  rows.push(
    facts.tailscale.running
      ? {
          label: t('welcome.host.tailscaleLabel'),
          value: t('welcome.host.tailscaleRunningPrefix', {
            ip: facts.tailscale.ip ?? '',
            suffix:
              facts.tailscale.machine && facts.tailscale.tailnet
                ? ` · ${facts.tailscale.machine}.${facts.tailscale.tailnet}`
                : '',
          }),
          note: facts.tailscale.note ?? undefined,
        }
      : {
          label: t('welcome.host.tailscaleLabel'),
          value: t('welcome.host.tailscaleNotRunning'),
          note: facts.tailscale.note ?? undefined,
        }
  )
  rows.push(
    facts.swap_total_bytes > 0
      ? {
          label: t('welcome.host.swapLabel'),
          value: formatBytes(facts.swap_total_bytes),
        }
      : {
          label: t('welcome.host.swapLabel'),
          value: t('welcome.host.swapNone'),
          note: t('welcome.host.swapNoneNote'),
        }
  )
  return rows
}
