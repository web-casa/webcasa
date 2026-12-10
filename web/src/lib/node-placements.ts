// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { NodePlacementReference } from '@/api/client'
import { translate, type TranslateFn } from '@/i18n'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

/** Placements listed by name before the rest are counted. */
const LISTED_PLACEMENTS = 5

function placementName(
  placement: NodePlacementReference,
  t: TranslateFn
): string {
  return placement.environment_name
    ? `${placement.project_name} / ${placement.environment_name}`
    : t('nodesLifecycle.placements.projectDefault', {
        project: placement.project_name,
      })
}

function nodeList(ids: number[], t: TranslateFn): string {
  return ids
    .map((id) =>
      id === 0
        ? t('nodesLifecycle.placements.controlPlane')
        : t('nodesLifecycle.placements.nodeId', { id })
    )
    .join(', ')
}

/**
 * Localized one-sentence description for the "Node removed" toast naming the
 * environments whose target nodes listed the removed node, and what they
 * target now. `null` when no placement named it.
 */
export function formatUpdatedPlacements(
  placements: NodePlacementReference[] | undefined,
  t: TranslateFn = defaultT
): string | null {
  if (!placements || placements.length === 0) return null
  const listed = placements.slice(0, LISTED_PLACEMENTS).map((placement) =>
    t('nodesLifecycle.placements.nowTargets', {
      placement: placementName(placement, t),
      targets: nodeList(placement.target_nodes, t),
    })
  )
  const more = placements.length - listed.length
  const listedText =
    more > 0
      ? t('nodesLifecycle.placements.listedWithMore', {
          listed: listed.join('; '),
          more,
        })
      : listed.join('; ')
  return t(
    placements.length === 1
      ? 'nodesLifecycle.placements.updatedSummaryOne'
      : 'nodesLifecycle.placements.updatedSummaryOther',
    {
      count: placements.length,
      listed: listedText,
    }
  )
}

/**
 * One sentence for the "Node removed" toast naming the environments whose
 * target nodes listed the removed node, and what they target now. `null`
 * when no placement named it (single-arg English default).
 */
export function describeUpdatedPlacements(
  placements: NodePlacementReference[] | undefined
): string | null {
  return formatUpdatedPlacements(placements, defaultT)
}
