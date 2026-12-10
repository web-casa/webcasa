// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { translate, type TranslateFn } from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

/** The member fields that say where its provisioning is. */
export interface MemberProgressInput {
  role: string
  status: string
  node_id?: number | null
  provisioning_step?: string | null
  provisioning_error?: string | null
}

export type MemberProgress =
  { tone: 'progress'; text: string } | { tone: 'error'; text: string }

/**
 * One line telling the operator what a cluster member is doing while the
 * cluster is created, from the step the backend records on its row
 * (`member_provisioning_step` in temps-providers). `null` once the member is
 * running, so a healthy cluster shows nothing extra.
 */
export function memberProgress(
  member: MemberProgressInput,
  t: TranslateFn = defaultT
): MemberProgress | null {
  const where =
    member.node_id != null
      ? t('serviceDetail.memberProgress.onNode', { nodeId: member.node_id })
      : t('serviceDetail.memberProgress.onControlPlane')

  if (member.status === 'failed' || member.provisioning_step === 'failed') {
    return {
      tone: 'error',
      text: member.provisioning_error
        ? member.provisioning_error
        : t('serviceDetail.memberProgress.failedFallback'),
    }
  }
  if (member.status === 'pending') {
    return {
      tone: 'progress',
      text:
        member.role === 'monitor'
          ? t('serviceDetail.memberProgress.queuedMonitor')
          : t('serviceDetail.memberProgress.queuedReplica'),
    }
  }
  if (member.status !== 'creating') return null

  switch (member.provisioning_step) {
    case 'waiting_for_health':
      return {
        tone: 'progress',
        text: t('serviceDetail.memberProgress.waitingForHealth', { where }),
      }
    case 'registering_dns':
      return {
        tone: 'progress',
        text: t('serviceDetail.memberProgress.registeringDns'),
      }
    case 'done':
      return {
        tone: 'progress',
        text: t('serviceDetail.memberProgress.joiningCluster'),
      }
    default:
      return {
        tone: 'progress',
        text: t('serviceDetail.memberProgress.pullingAndStarting', { where }),
      }
  }
}
