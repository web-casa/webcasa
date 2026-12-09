// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { TeamRole } from '@/api/client/types.gen'
import type { TranslateFn } from '@/i18n'

/**
 * What each role actually restricts today.
 *
 * Deliberately not phrased as "read-only" / "full control". Project roles
 * currently narrow a specific set of actions — deploying, environments and
 * environment variables, project settings, custom domains, and deleting
 * the project. Actions outside that set (backups, storage, sandboxes,
 * status pages, error tracking, and so on) are not yet narrowed by the
 * project role and still follow the member's instance-wide role.
 *
 * Describing a role as more restrictive than it is enforced to be is worse
 * than describing nothing, because an operator grants on the strength of
 * the label: "read-only" reads as a safe default for a contractor, and it
 * is not one yet. See ROLE_ENFORCEMENT_NOTE, which is rendered wherever a
 * role is chosen.
 */
export const ROLE_DESCRIPTIONS: Record<TeamRole, string> = {
  owner:
    'Deploy, manage env vars, settings and domains, and delete the service',
  admin:
    'Deploy, manage env vars, settings and domains. Cannot delete the service',
  deployer: 'Deploy and manage env vars. Cannot change settings or domains',
  viewer: 'Cannot deploy, or change env vars, settings or domains',
}

/**
 * Shown next to every role picker. The honest scope of what a role gates,
 * so nobody grants `viewer` expecting a read-only contractor account.
 */
export const ROLE_ENFORCEMENT_NOTE =
  'Roles currently restrict deployments, environment variables, service ' +
  'settings, domains and service deletion. Other actions still follow the ' +
  "member's instance-wide role."

export function getRoleDescriptions(t?: TranslateFn): Record<TeamRole, string> {
  if (!t) return ROLE_DESCRIPTIONS
  return {
    owner: t('teamDetail.roleDesc.owner'),
    admin: t('teamDetail.roleDesc.admin'),
    deployer: t('teamDetail.roleDesc.deployer'),
    viewer: t('teamDetail.roleDesc.viewer'),
  }
}

export function getRoleEnforcementNote(t?: TranslateFn): string {
  return t ? t('teamDetail.roleEnforcementNote') : ROLE_ENFORCEMENT_NOTE
}

export function getTeamRoleLabel(role: TeamRole, t?: TranslateFn): string {
  if (!t) return role
  switch (role) {
    case 'owner':
      return t('teamDetail.roleLabel.owner')
    case 'admin':
      return t('teamDetail.roleLabel.admin')
    case 'deployer':
      return t('teamDetail.roleLabel.deployer')
    case 'viewer':
      return t('teamDetail.roleLabel.viewer')
  }
}

export interface AddMemberDialogProps {
  teamId: number
  existingUserIds: number[]
  open: boolean
  onOpenChange: (open: boolean) => void
}

export interface EditTeamDialogProps {
  teamId: number
  name: string
  description: string | null | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
}
