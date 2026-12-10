// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Badge } from '@/components/ui/badge'
import { useI18n } from '@/i18n'
import { getNodeRoleBadge, nodeSchedulingRole } from '@/lib/node-role'

/**
 * Badge for a node's scheduling role (`temps.sh/role=dedicated|builder|edge`).
 * Renders nothing for an ordinary worker.
 */
export function NodeRoleBadge({
  labels,
  className,
}: {
  labels: unknown
  className?: string
}) {
  const { t } = useI18n()
  const role = nodeSchedulingRole(labels)
  if (!role) return null
  const { label, description } = getNodeRoleBadge(t)[role]
  return (
    <Badge
      variant={role === 'dedicated' ? 'default' : 'secondary'}
      className={className ?? 'text-[10px]'}
      title={description}
    >
      {label}
    </Badge>
  )
}
