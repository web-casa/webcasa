// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  addTeamMemberMutation,
  getProjectsOptions,
  getTeamOptions,
  getTeamQueryKey,
  listTeamMembersOptions,
  listTeamMembersQueryKey,
  listTeamProjectsOptions,
  listTeamProjectsQueryKey,
  listUsersOptions,
  listTeamsQueryKey,
  removeTeamMemberMutation,
  updateTeamMutation,
  updateTeamMemberRoleMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type { TeamMemberResponse, TeamRole } from '@/api/client/types.gen'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { PageHeader } from '@/components/layout/PageContainer'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n } from '@/i18n'
import {
  ArrowLeft,
  FolderGit2,
  Pencil,
  Plus,
  Trash2,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { PageState } from '@temps-sdk/ds'
import { ReadFailure } from '@/components/ui/read-failure'
import { isVerifiedNotFound } from '@/lib/read-failure'
import { toast } from 'sonner'
import {
  getRoleDescriptions,
  getRoleEnforcementNote,
  getTeamRoleLabel,
  type AddMemberDialogProps,
  type EditTeamDialogProps,
} from './TeamDetail-shared'

const TEAM_ROLES: TeamRole[] = ['owner', 'admin', 'deployer', 'viewer']

/** Shared role picker so the wording stays identical everywhere. */
export function RoleSelect({
  value,
  onChange,
  disabled,
  id,
}: {
  value: TeamRole
  onChange: (role: TeamRole) => void
  disabled?: boolean
  id?: string
}) {
  const { t } = useI18n()
  const roleDescriptions = getRoleDescriptions(t)
  return (
    <Select
      value={value}
      onValueChange={(v) => onChange(v as TeamRole)}
      disabled={disabled}
    >
      <SelectTrigger id={id}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {TEAM_ROLES.map((role) => (
          <SelectItem key={role} value={role}>
            <span>{getTeamRoleLabel(role, t)}</span>
            <span className="ml-2 text-xs text-muted-foreground">
              {roleDescriptions[role]}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function AddMemberDialog({
  teamId,
  existingUserIds,
  open,
  onOpenChange,
}: AddMemberDialogProps) {
  const { t } = useI18n()
  const roleDescriptions = getRoleDescriptions(t)
  const queryClient = useQueryClient()
  const [userId, setUserId] = useState<string>('')
  const [role, setRole] = useState<TeamRole>('viewer')

  const { data: users, isLoading: usersLoading } = useQuery(
    listUsersOptions({ query: { include_deleted: false } })
  )

  // Users already on the team would just 409 — leave them out of the picker.
  const available = useMemo(
    () => (users ?? []).filter((u) => !existingUserIds.includes(u.user.id)),
    [users, existingUserIds]
  )

  const addMutation = useMutation({
    ...addTeamMemberMutation(),
    onSuccess: (member) => {
      queryClient.invalidateQueries({
        queryKey: listTeamMembersQueryKey({ path: { team_id: teamId } }),
      })
      toast.success(
        t('teamDetail.memberAddedToast', {
          member: member?.user_email ?? t('teamDetail.memberFallback'),
          role: member?.role
            ? getTeamRoleLabel(member.role, t)
            : getTeamRoleLabel(role, t),
        })
      )
      onOpenChange(false)
      setUserId('')
      setRole('viewer')
    },
    onError: (err: Error) => {
      toast.error(err.message || t('teamDetail.addMemberError'))
    },
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('teamDetail.addMemberTitle')}</DialogTitle>
          <DialogDescription>
            {t('teamDetail.addMemberDescription')}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="member-user">{t('teamDetail.userLabel')}</Label>
            {usersLoading ? (
              <Skeleton className="h-9 w-full" />
            ) : (
              <Select value={userId} onValueChange={setUserId}>
                <SelectTrigger id="member-user">
                  <SelectValue
                    placeholder={t('teamDetail.selectUserPlaceholder')}
                  />
                </SelectTrigger>
                <SelectContent>
                  {available.map((u) => (
                    <SelectItem key={u.user.id} value={String(u.user.id)}>
                      {u.user.name} ({u.user.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {!usersLoading && available.length === 0 && (
              <p className="text-xs text-muted-foreground">
                {t('teamDetail.allUsersAlreadyMembers')}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="member-role">{t('teamDetail.roleLabel')}</Label>
            <RoleSelect id="member-role" value={role} onChange={setRole} />
            <p className="text-xs text-muted-foreground">
              {roleDescriptions[role]}
            </p>
            <p className="text-xs text-muted-foreground">
              {getRoleEnforcementNote(t)}
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={addMutation.isPending}
          >
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() =>
              addMutation.mutate({
                path: { team_id: teamId },
                body: { user_id: Number(userId), role },
              })
            }
            disabled={!userId || addMutation.isPending}
          >
            {addMutation.isPending
              ? t('teamDetail.adding')
              : t('teamDetail.addMemberTitle')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Rename a team / change its description. The slug is deliberately absent:
 * it's the stable handle the CLI and scripts address the team by, so it is
 * fixed at creation rather than quietly editable here.
 */
function EditTeamDialog({
  teamId,
  name,
  description,
  open,
  onOpenChange,
}: EditTeamDialogProps) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [draftName, setDraftName] = useState(name)
  const [draftDescription, setDraftDescription] = useState(description ?? '')
  const editKey = open
    ? `${teamId}\u0000${name}\u0000${description ?? ''}`
    : null
  const [loadedEditKey, setLoadedEditKey] = useState<string | null>(editKey)

  if (editKey !== loadedEditKey) {
    setLoadedEditKey(editKey)
    setDraftName(name)
    setDraftDescription(description ?? '')
  }

  const updateMutation = useMutation({
    ...updateTeamMutation(),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({
        queryKey: getTeamQueryKey({ path: { team_id: teamId } }),
      })
      queryClient.invalidateQueries({ queryKey: listTeamsQueryKey() })
      toast.success(
        t('teamDetail.teamUpdatedToast', { name: updated?.name ?? draftName })
      )
      onOpenChange(false)
    },
    onError: (err: Error) => {
      toast.error(err.message || t('teamDetail.updateTeamError'))
    },
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('teamDetail.editTeamTitle')}</DialogTitle>
          <DialogDescription>
            {t('teamDetail.editTeamDescription')}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="edit-team-name">{t('teamDetail.nameLabel')}</Label>
            <Input
              id="edit-team-name"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-team-description">
              {t('teamDetail.descriptionLabel')}
            </Label>
            <Input
              id="edit-team-description"
              value={draftDescription}
              onChange={(e) => setDraftDescription(e.target.value)}
              placeholder={t('teamDetail.descriptionPlaceholder')}
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={updateMutation.isPending}
          >
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() =>
              updateMutation.mutate({
                path: { team_id: teamId },
                body: {
                  name: draftName.trim(),
                  description: draftDescription.trim() || null,
                },
              })
            }
            disabled={!draftName.trim() || updateMutation.isPending}
          >
            {updateMutation.isPending
              ? t('teamDetail.saving')
              : t('teamDetail.saveChanges')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Inline role editor for one membership. */
function MemberRoleCell({
  teamId,
  member,
}: {
  teamId: number
  member: TeamMemberResponse
}) {
  const { t } = useI18n()
  const queryClient = useQueryClient()

  const updateMutation = useMutation({
    ...updateTeamMemberRoleMutation(),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: listTeamMembersQueryKey({ path: { team_id: teamId } }),
      })
      toast.success(t('teamDetail.roleUpdatedToast'))
    },
    onError: (err: Error) => {
      toast.error(err.message || t('teamDetail.updateRoleError'))
    },
  })

  return (
    <RoleSelect
      value={member.role}
      disabled={updateMutation.isPending}
      onChange={(role) =>
        updateMutation.mutate({
          path: { team_id: teamId, user_id: member.user_id },
          body: { role },
        })
      }
    />
  )
}

function MembersSkeleton() {
  return (
    <div className="space-y-2">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  )
}

export function TeamDetail() {
  const { t } = useI18n()
  const { teamId: teamIdParam } = useParams<{ teamId: string }>()
  const teamId = Number(teamIdParam)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { setBreadcrumbs } = useBreadcrumbs()
  const [addOpen, setAddOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [memberToRemove, setMemberToRemove] =
    useState<TeamMemberResponse | null>(null)

  const {
    data: team,
    isLoading: teamLoading,
    error: teamError,
    refetch: refetchTeam,
    isFetching: teamFetching,
  } = useQuery({
    ...getTeamOptions({ path: { team_id: teamId } }),
    enabled: Number.isFinite(teamId),
  })
  const { data: members, isLoading: membersLoading } = useQuery({
    ...listTeamMembersOptions({ path: { team_id: teamId } }),
    enabled: Number.isFinite(teamId),
  })
  const { data: grants, isLoading: grantsLoading } = useQuery({
    ...listTeamProjectsOptions({ path: { team_id: teamId } }),
    enabled: Number.isFinite(teamId),
  })
  // Grants carry project ids only; the list gives them names.
  const { data: projects } = useQuery(
    getProjectsOptions({ query: { per_page: 100 } })
  )

  usePageTitle(
    team?.name
      ? t('teamDetail.pageTitleWithName', { name: team.name })
      : t('teamDetail.pageTitleDefault')
  )

  useEffect(() => {
    setBreadcrumbs([
      { label: t('teamDetail.breadcrumbTeams'), href: '/settings/teams' },
      { label: team?.name ?? t('teamDetail.pageTitleDefault') },
    ])
  }, [setBreadcrumbs, team?.name, t])

  const removeMutation = useMutation({
    ...removeTeamMemberMutation(),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: listTeamMembersQueryKey({ path: { team_id: teamId } }),
      })
      queryClient.invalidateQueries({
        queryKey: listTeamProjectsQueryKey({ path: { team_id: teamId } }),
      })
      queryClient.invalidateQueries({
        queryKey: getTeamQueryKey({ path: { team_id: teamId } }),
      })
      toast.success(t('teamDetail.memberRemovedToast'))
      setMemberToRemove(null)
    },
    onError: (err: Error) => {
      toast.error(err.message || t('teamDetail.removeMemberError'))
    },
  })

  // Grants store project ids, but the project route is keyed by slug —
  // linking by id 404s. Fall back to showing the id un-linked when the
  // project isn't in the caller's own visible list.
  const projectFor = (id: number) =>
    projects?.projects?.find((p) => p.id === id)
  const projectName = (id: number) =>
    projectFor(id)?.name ?? t('teamDetail.serviceFallback', { id })

  const memberList = members ?? []
  const grantList = grants ?? []

  // A team that cannot be read is not an empty team: without this the page
  // drew an "Edit team" shell with no members around an unknown id.
  if (teamError && !team) {
    return (
      <div className="w-full min-w-0 space-y-6">
        {isVerifiedNotFound(teamError) ? (
          <PageState
            variant="empty"
            icon={Users}
            title={t('teamDetail.notFoundTitle')}
            description={t('teamDetail.notFoundDescription', {
              id: teamIdParam ?? '',
            })}
            action={
              <Button asChild>
                <Link to="/settings/teams">{t('teamDetail.backToTeams')}</Link>
              </Button>
            }
          />
        ) : (
          <>
            <ReadFailure
              resource={t('teamDetail.readFailureResource')}
              error={teamError}
              onRetry={() => void refetchTeam()}
              retrying={teamFetching}
            />
            <Button asChild variant="outline" size="sm">
              <Link to="/settings/teams">{t('teamDetail.backToTeams')}</Link>
            </Button>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/settings/teams')}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          {t('teamDetail.backToTeams')}
        </Button>
      </div>

      <PageHeader
        title={
          teamLoading ? (
            <>
              <span className="sr-only">{t('teamDetail.loadingTeamSr')}</span>
              <span
                aria-hidden="true"
                className="inline-block h-8 w-64 animate-pulse rounded-md bg-muted align-middle"
              />
            </>
          ) : (
            (team?.name ?? t('teamDetail.pageTitleDefault'))
          )
        }
        description={team?.description || t('teamDetail.noDescription')}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => setEditOpen(true)}
            disabled={!team}
          >
            <Pencil className="mr-2 h-4 w-4" />
            {t('teamDetail.editTeamTitle')}
          </Button>
        }
      />

      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              {t('teamDetail.membersTitle')}
            </CardTitle>
            <CardDescription>
              {t('teamDetail.membersDescription')}
            </CardDescription>
          </div>
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            {t('teamDetail.addMemberTitle')}
          </Button>
        </CardHeader>
        <CardContent>
          {membersLoading ? (
            <MembersSkeleton />
          ) : memberList.length === 0 ? (
            <EmptyState
              icon={Users}
              title={t('teamDetail.noMembersTitle')}
              description={t('teamDetail.noMembersDescription')}
              action={
                <Button onClick={() => setAddOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  {t('teamDetail.addMemberTitle')}
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('teamDetail.colName')}</TableHead>
                    <TableHead className="hidden md:table-cell">
                      {t('teamDetail.colEmail')}
                    </TableHead>
                    <TableHead>{t('teamDetail.colRoleInTeam')}</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {memberList.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell className="font-medium">
                        {member.user_name ??
                          t('teamDetail.userIdFallback', {
                            id: member.user_id,
                          })}
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">
                        {member.user_email ?? '—'}
                      </TableCell>
                      <TableCell>
                        <MemberRoleCell teamId={teamId} member={member} />
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={t('teamDetail.removeMemberAria', {
                            name:
                              member.user_name ??
                              t('teamDetail.removeMemberDefaultName'),
                          })}
                          onClick={() => setMemberToRemove(member)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FolderGit2 className="h-4 w-4" />
            {t('teamDetail.servicesTitle')}
          </CardTitle>
          <CardDescription>
            {t('teamDetail.servicesDescription')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {grantsLoading ? (
            <MembersSkeleton />
          ) : grantList.length === 0 ? (
            <EmptyState
              icon={FolderGit2}
              title={t('teamDetail.noServiceAccessTitle')}
              description={t('teamDetail.noServiceAccessDescription')}
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('teamDetail.colService')}</TableHead>
                    <TableHead>{t('teamDetail.colTeamRole')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {grantList.map((grant) => (
                    <TableRow
                      key={grant.id}
                      className={
                        projectFor(grant.project_id)
                          ? 'cursor-pointer'
                          : undefined
                      }
                      onClick={() => {
                        const slug = projectFor(grant.project_id)?.slug
                        if (slug) navigate(`/projects/${slug}`)
                      }}
                    >
                      <TableCell className="font-medium">
                        {projectName(grant.project_id)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {getTeamRoleLabel(grant.role, t)}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <EditTeamDialog
        teamId={teamId}
        name={team?.name ?? ''}
        description={team?.description}
        open={editOpen}
        onOpenChange={setEditOpen}
      />

      <AddMemberDialog
        teamId={teamId}
        existingUserIds={memberList.map((m) => m.user_id)}
        open={addOpen}
        onOpenChange={setAddOpen}
      />

      <ConfirmDeleteDialog
        open={memberToRemove !== null}
        onOpenChange={(open) => {
          if (!open) setMemberToRemove(null)
        }}
        resourceType={t('teamDetail.removeResourceType')}
        resourceName={
          memberToRemove?.user_name ||
          memberToRemove?.user_email ||
          (memberToRemove
            ? t('teamDetail.removeFallbackName', { id: memberToRemove.user_id })
            : '')
        }
        verb={t('teamDetail.removeVerb')}
        consequences={t('teamDetail.removeConsequences', {
          team: team?.name ?? t('teamDetail.thisTeam'),
        })}
        irreversible={false}
        isPending={removeMutation.isPending}
        onConfirm={() => {
          if (memberToRemove) {
            removeMutation.mutate({
              path: {
                team_id: teamId,
                user_id: memberToRemove.user_id,
              },
            })
          }
        }}
      />
    </div>
  )
}
