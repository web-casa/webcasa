// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Info } from 'lucide-react'
import { useI18n } from '@/i18n'

/**
 * What the two private ranges on the Worker Nodes page are for. A worker
 * that joined outbound (it dials the control plane, with no address of its
 * own) shows the same mesh address under
 * "Node address" and "Mesh", and its containers use a second range, which
 * users read as a collision. They cannot overlap: the cluster refuses a
 * container range that overlaps the mesh pool (`PoolOverlapsMesh`).
 */
export function NodeAddressRanges({
  meshCidr,
  meshReady = true,
  computeCidr,
  subnetPrefixLen,
}: {
  meshCidr: string | null | undefined
  /** False while the private network starts: nodes have no address yet. */
  meshReady?: boolean
  computeCidr: string | null | undefined
  subnetPrefixLen: number | null | undefined
}) {
  const { t } = useI18n()
  if (!meshCidr && !computeCidr) return null
  return (
    <div className="flex gap-2 rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
      <Info className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="space-y-1">
        {meshCidr && (
          <p>
            <code className="font-mono">{meshCidr}</code>
            {t('nodesMesh.addressRanges.meshPrefix')}
            <strong>{t('nodesMesh.addressRanges.meshColumn')}</strong>
            {meshReady
              ? t('nodesMesh.addressRanges.meshReadyMid')
              : t('nodesMesh.addressRanges.meshStartingMid')}
            <strong>{t('nodesMesh.addressRanges.nodeAddressColumn')}</strong>
            {t('nodesMesh.addressRanges.meshOwnPrefix')}
            <code>--private-address</code>
            {t('nodesMesh.addressRanges.meshOwnSuffix')}
          </p>
        )}
        {computeCidr && (
          <p>
            <code className="font-mono">{computeCidr}</code>
            {subnetPrefixLen
              ? t('nodesMesh.addressRanges.computeWithPrefix', {
                  prefixLen: subnetPrefixLen,
                })
              : t('nodesMesh.addressRanges.computePlain')}
          </p>
        )}
        {meshCidr && computeCidr && (
          <p>{t('nodesMesh.addressRanges.noOverlap')}</p>
        )}
      </div>
    </div>
  )
}
