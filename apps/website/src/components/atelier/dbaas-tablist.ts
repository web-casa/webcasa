// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { DbaasEngineId } from '@/data/dbaas-data';

/**
 * Resolve the next tab index for a horizontal WAI-ARIA tablist.
 * Returns `null` when the key is not a tablist navigation key.
 */
export function resolveTablistKeyNextIndex(
  key: string,
  currentIndex: number,
  totalCount: number
): number | null {
  if (totalCount <= 0) return null;
  switch (key) {
    case 'ArrowRight':
      return (currentIndex + 1) % totalCount;
    case 'ArrowLeft':
      return (currentIndex - 1 + totalCount) % totalCount;
    case 'Home':
      return 0;
    case 'End':
      return totalCount - 1;
    default:
      return null;
  }
}

/**
 * Guard async clipboard write confirmations so switching engines while
 * `navigator.clipboard.writeText` is still pending never flashes "Copied"
 * on the newly selected engine.
 */
export function shouldApplyCopyConfirmation(
  requestedEngineId: DbaasEngineId,
  currentEngineId: DbaasEngineId
): boolean {
  return requestedEngineId === currentEngineId;
}
