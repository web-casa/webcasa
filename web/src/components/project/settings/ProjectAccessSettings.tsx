// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Project access — which teams can reach this project.
 *
 * This is the screen where a project stops being open to everyone. With no
 * grants, any user holding the relevant instance permission can reach it;
 * the first grant restricts it to the listed teams (plus instance admins,
 * who are never scoped by team membership). The banner states which of the
 * two states the project is currently in, because that distinction is the
 * whole feature and is invisible otherwise.
 */
import { ProjectResponse } from '@/api/client'
import {
  grantProjectAccessMutation,
  listProjectAccessOptions,
  listProjectAccessQueryKey,
  listTeamsOptions,
  revokeProjectAccessMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type { ProjectAccessResponse, TeamRole } from '@/api/client/types.gen'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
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
import { Callout, DataTable, PageState } from '@temps-sdk/ds'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { useI18n } from '@/i18n'
import { RoleSelect } from '@/pages/TeamDetail'
import {
  getRoleDescriptions,
  getRoleEnforcementNote,
  getTeamRoleLabel,
} from '@/pages/TeamDetail-shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Globe, Lock, Plus, Trash2, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { PageHeader, SettingsSurface } from '@temps-sdk/ds'

interface ProjectAccessSettingsProps {
  project: ProjectResponse
}

export function ProjectAccessSettings({ project }: ProjectAccessSettingsProps) {
  const { t } = useI18n()
  const roleDescriptions = getRoleDescriptions(t)
  const roleEnforcementNote = getRoleEnforcementNote(t)
  const queryClient = useQueryClient()
  const [grantOpen, setGrantOpen] = useState(false)
  const [teamId, setTeamId] = useState<string>('')
  const [role, setRole] = useState<TeamRole>('viewer')
  const [grantToRevoke, setGrantToRevoke] =
    useState<ProjectAccessResponse | null>(null)

  const accessQueryKey = listProjectAccessQueryKey({
    path: { project_id: project.id },
  })

  const {
    data: grants,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery(listProjectAccessOptions({ path: { project_id: project.id } }))

  const {
    data: teamsData,
    isLoading: teamsLoading,
    isError: teamsFailed,
    refetch: retryTeams,
  } = useQuery(listTeamsOptions({ query: { page: 1, page_size: 100 } }))

  const teams = useMemo(() => teamsData?.teams ?? [], [teamsData?.teams])
  const grantList = useMemo(() => grants ?? [], [grants])

  // Regranting an existing team is an upsert server-side, but offering it in
  // the "add" picker reads as a bug — the row is already in the table.
  const availableTeams = useMemo(
    () => teams.filter((t) => !grantList.some((g) => g.team_id === t.id)),
    [teams, grantList]
  )

  const teamName = (id: number) =>
    teams.find((team) => team.id === id)?.name ??
    t('projectAccess.teamFallback', { id })

  const grantMutation = useMutation({
    ...grantProjectAccessMutation(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: accessQueryKey })
      toast.success(t('projectAccess.toast.granted'))
      setGrantOpen(false)
      setTeamId('')
      setRole('viewer')
    },
    onError: (err: Error) => {
      toast.error(err.message || t('projectAccess.toast.grantFailed'))
    },
  })

  const revokeMutation = useMutation({
    ...revokeProjectAccessMutation(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: accessQueryKey })
      toast.success(t('projectAccess.toast.revoked'))
      setGrantToRevoke(null)
    },
    onError: (err: Error) => {
      toast.error(err.message || t('projectAccess.toast.revokeFailed'))
    },
  })

  const isRestricted = grantList.length > 0

  // A list page: one header, then the teams on the page itself, not in a box.
  return (
    <SettingsSurface>
      <div className="space-y-6">
        <PageHeader
          title={t('projectAccess.title')}
          description={t('projectAccess.description')}
          actions={
            <Button
              onClick={() => setGrantOpen(true)}
              disabled={
                isLoading ||
                isError ||
                teamsLoading ||
                teamsFailed ||
                availableTeams.length === 0
              }
            >
              <Plus className="mr-2 h-4 w-4" />
              {t('projectAccess.grantAccess')}
            </Button>
          }
        />

        {!isLoading &&
          !isError &&
          !teamsLoading &&
          !teamsFailed &&
          teams.length > 0 &&
          availableTeams.length === 0 && (
            <p className="text-sm text-muted-foreground">
              {t('projectAccess.allTeamsHaveAccess')}
            </p>
          )}

        {!isLoading && !isError && (
          <Alert>
            {isRestricted ? (
              <Lock className="h-4 w-4" />
            ) : (
              <Globe className="h-4 w-4" />
            )}
            <AlertTitle>
              {isRestricted
                ? t('projectAccess.status.restrictedTitle')
                : t('projectAccess.status.openTitle')}
            </AlertTitle>
            <AlertDescription>
              {isRestricted
                ? t('projectAccess.status.restrictedDescription')
                : t('projectAccess.status.openDescription')}
            </AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              {t('projectAccess.card.title')}
            </CardTitle>
            <CardDescription>
              {t('projectAccess.card.descriptionPrefix')} {roleEnforcementNote}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {teamsFailed && (
                <Callout
                  tone="warning"
                  title={t('projectAccess.teamsError.title')}
                >
                  {t('projectAccess.teamsError.description')}
                  <Button
                    variant="link"
                    size="sm"
                    onClick={() => void retryTeams()}
                  >
                    {t('projectAccess.teamsError.retry')}
                  </Button>
                </Callout>
              )}
              {isError && grants !== undefined && (
                <Callout
                  tone="error"
                  title={t('projectAccess.refreshError.title')}
                >
                  {t('projectAccess.refreshError.description')}{' '}
                  <Button
                    variant="link"
                    size="sm"
                    onClick={() => void refetch()}
                  >
                    {t('common.retry')}
                  </Button>
                </Callout>
              )}
              {isError && grants === undefined ? (
                <PageState
                  variant="failed"
                  size="compact"
                  icon={Users}
                  title={t('projectAccess.loadError.title')}
                  description={
                    error instanceof Error
                      ? error.message
                      : t('projectAccess.loadError.fallback')
                  }
                  action={
                    <Button onClick={() => void refetch()}>
                      {t('common.retry')}
                    </Button>
                  }
                />
              ) : !isLoading &&
                !teamsLoading &&
                !teamsFailed &&
                teams.length === 0 &&
                grantList.length === 0 ? (
                <PageState
                  variant="not-set-up"
                  size="compact"
                  icon={Users}
                  title={t('projectAccess.noTeams.title')}
                  requirement={t('projectAccess.noTeams.requirement')}
                  example={t('projectAccess.noTeams.example')}
                  settingsHref="/settings/teams"
                  settingsLabel={t('projectAccess.noTeams.settingsLabel')}
                />
              ) : !isLoading && grantList.length === 0 && !teamsLoading ? (
                <PageState
                  variant="empty"
                  size="compact"
                  icon={Globe}
                  title={t('projectAccess.empty.title')}
                  description={t('projectAccess.empty.description')}
                  action={
                    !teamsFailed && (
                      <Button onClick={() => setGrantOpen(true)}>
                        <Plus className="size-4 mr-2" />
                        {t('projectAccess.grantAccess')}
                      </Button>
                    )
                  }
                />
              ) : (
                <DataTable
                  aria-label={t('projectAccess.table.ariaLabel')}
                  rows={grantList}
                  rowKey={(grant) => grant.id}
                  isLoading={
                    isLoading || (teamsLoading && grantList.length === 0)
                  }
                  columns={[
                    {
                      key: 'team',
                      header: t('projectAccess.table.colTeam'),
                      render: (grant) => (
                        <Link
                          to={`/settings/teams/${grant.team_id}`}
                          className="font-medium hover:underline"
                        >
                          {teamName(grant.team_id)}
                        </Link>
                      ),
                    },
                    {
                      key: 'role',
                      header: t('projectAccess.table.colRole'),
                      render: (grant) => (
                        <>
                          <span className="capitalize">
                            {getTeamRoleLabel(grant.role, t)}
                          </span>
                          <span className="ml-2 text-xs text-muted-foreground">
                            {roleDescriptions[grant.role]}
                          </span>
                        </>
                      ),
                    },
                    {
                      key: 'actions',
                      header: (
                        <span className="sr-only">
                          {t('projectAccess.table.colActions')}
                        </span>
                      ),
                      className: 'w-10',
                      render: (grant) => (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={t('projectAccess.table.revokeAria', {
                            team: teamName(grant.team_id),
                          })}
                          onClick={() => setGrantToRevoke(grant)}
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      ),
                    },
                  ]}
                />
              )}
            </div>
          </CardContent>
        </Card>

        <Dialog open={grantOpen} onOpenChange={setGrantOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('projectAccess.dialog.title')}</DialogTitle>
              <DialogDescription>
                {isRestricted
                  ? t('projectAccess.dialog.descAdditional')
                  : t('projectAccess.dialog.descFirst')}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label htmlFor="access-team">
                  {t('projectAccess.table.colTeam')}
                </Label>
                <Select value={teamId} onValueChange={setTeamId}>
                  <SelectTrigger id="access-team">
                    <SelectValue
                      placeholder={t('projectAccess.dialog.teamPlaceholder')}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {availableTeams.map((team) => (
                      <SelectItem key={team.id} value={String(team.id)}>
                        {team.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {availableTeams.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    {t('projectAccess.dialog.noAvailableTeams')}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="access-role">
                  {t('projectAccess.table.colRole')}
                </Label>
                <RoleSelect id="access-role" value={role} onChange={setRole} />
                <p className="text-xs text-muted-foreground">
                  {roleDescriptions[role]}
                </p>
                <p className="text-xs text-muted-foreground">
                  {roleEnforcementNote}
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setGrantOpen(false)}
                disabled={grantMutation.isPending}
              >
                {t('common.cancel')}
              </Button>
              <Button
                onClick={() =>
                  grantMutation.mutate({
                    path: { project_id: project.id },
                    body: { team_id: Number(teamId), role },
                  })
                }
                disabled={!teamId || grantMutation.isPending}
              >
                {grantMutation.isPending
                  ? t('projectAccess.dialog.granting')
                  : t('projectAccess.grantAccess')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <ConfirmDeleteDialog
          open={grantToRevoke !== null}
          onOpenChange={(open) => {
            if (!open) setGrantToRevoke(null)
          }}
          verb={t('projectAccess.revoke.verb')}
          confirmLabel={t('projectAccess.revoke.confirmLabel')}
          resourceType={t('projectAccess.revoke.resourceType')}
          resourceName={grantToRevoke ? teamName(grantToRevoke.team_id) : ''}
          consequences={
            grantList.length === 1
              ? t('projectAccess.revoke.consequencesLast')
              : t('projectAccess.revoke.consequences')
          }
          irreversible={false}
          isPending={revokeMutation.isPending}
          onConfirm={() => {
            if (grantToRevoke) {
              revokeMutation.mutate({
                path: {
                  project_id: project.id,
                  team_id: grantToRevoke.team_id,
                },
              })
            }
          }}
        />
      </div>
    </SettingsSurface>
  )
}
