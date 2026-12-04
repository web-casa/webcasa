// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useMemo } from 'react'
import type { AreaStatuses } from './area-state'

/**
 * Which views of one service hold anything, by section id.
 * Analytics has been pruned from this edition, so no per-service probe is needed.
 */
export function useServiceAreaStates(
  _projectId: number | undefined
): AreaStatuses {
  return useMemo<AreaStatuses>(() => ({}), [])
}
