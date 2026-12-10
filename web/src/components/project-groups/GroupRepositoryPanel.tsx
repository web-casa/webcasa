// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState } from 'react'
import { Link } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  AlertTriangle,
  Check,
  FolderGit2,
  GitBranch,
  Globe,
  MoreHorizontal,
  Plus,
} from 'lucide-react'
import {
  setGroupRepositoryMutation,
  setRepositoryInheritanceMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  ProjectGroupMemberResponse,
  ProjectGroupResponse,
} from '@/api/client'
import { ServiceIcon } from '@/components/project/ServiceIcon'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useI18n } from '@/i18n'
import { DisconnectRepositoryDialog } from './DisconnectRepositoryDialog'
import { normalizeDirectory } from './repository-import'
import { useInvalidateGroups } from './useProjectGroups'

interface GroupRepositoryPanelProps {
  group: ProjectGroupResponse
  onConnect: () => void
  onImport: () => void
}

/**
 * The project's repository and how each service relates to it: the one
 * place to see which directory each app deploys from, and to bring a
 * service back in line when it drifted.
 */
export function GroupRepositoryPanel({
  group,
  onConnect,
  onImport,
}: GroupRepositoryPanelProps) {
  const { t } = useI18n()
  const repo = group.repository
  const invalidate = useInvalidateGroups()
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)
  const reapply = useMutation({
    ...setGroupRepositoryMutation(),
    meta: { errorTitle: t('groupRepo.toast.reapplyFailedTitle') },
  })
  const follow = useMutation({
    ...setRepositoryInheritanceMutation(),
    meta: { errorTitle: t('groupRepo.toast.updateServiceFailedTitle') },
  })

  if (!repo) {
    return (
      <section
        aria-labelledby="group-repository"
        className="flex flex-col gap-4 rounded-lg border border-dashed px-5 py-5 sm:flex-row sm:items-center"
      >
        <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
          <FolderGit2 className="size-5" />
        </div>
        <div className="flex-1 space-y-1">
          <h2 id="group-repository" className="font-semibold">
            {t('groupRepo.panel.emptyTitle')}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t('groupRepo.panel.emptyDescPrefix')} <code>apps/web</code>{' '}
            {t('groupRepo.panel.emptyDescAnd')} <code>apps/api</code>
            {t('groupRepo.panel.emptyDescSuffix')}
          </p>
        </div>
        <Button onClick={onConnect} className="shrink-0">
          {t('groupRepo.panel.connectAction')}
        </Button>
      </section>
    )
  }

  const repoLabel = `${repo.repo_owner}/${repo.repo_name}`
  const sameRepo = (p: ProjectGroupMemberResponse) =>
    p.repo_owner === repo.repo_owner && p.repo_name === repo.repo_name
  const drifted = group.projects.filter(
    (p) => p.inherits_repository && p.follows_repository === false
  )
  const followers = group.projects.filter((p) => p.inherits_repository)

  const isPublic = Boolean(repo.public_provider)
  const connectionMissing = !repo.git_provider_connection_id && !isPublic

  const retry = async () => {
    if (connectionMissing) {
      onConnect()
      return
    }
    try {
      const result = await reapply.mutateAsync({
        path: { group_id: group.id },
        body: {
          ...(isPublic
            ? { public_provider: repo.public_provider }
            : { git_provider_connection_id: repo.git_provider_connection_id }),
          repo_owner: repo.repo_owner,
          repo_name: repo.repo_name,
          main_branch: repo.main_branch,
        },
      })
      await invalidate()
      const failed = result.services.filter((s) => s.error)
      if (failed.length > 0) {
        toast.error(`${failed[0].name}: ${failed[0].error}`)
      } else {
        toast.success(
          t('groupRepo.toast.reappliedAll', {
            repo: repoLabel,
            branch: repo.main_branch,
          })
        )
      }
    } catch {
      // The app-wide mutation handler already toasts this failure.
    }
  }

  const setFollowing = async (
    service: ProjectGroupMemberResponse,
    inherit: boolean
  ) => {
    try {
      await follow.mutateAsync({
        path: { group_id: group.id, project_id: service.id },
        body: { inherit },
      })
      await invalidate()
      toast.success(
        inherit
          ? t('groupRepo.toast.serviceNowFollows', {
              serviceName: service.name,
              repo: repoLabel,
              branch: repo.main_branch,
            })
          : t('groupRepo.toast.serviceStoppedFollowing', {
              serviceName: service.name,
            })
      )
    } catch {
      // The app-wide mutation handler already toasts this failure.
    }
  }

  return (
    <section aria-labelledby="group-repository" className="rounded-lg border">
      <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
        <FolderGit2
          className="size-5 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h2
            id="group-repository"
            className="flex flex-wrap items-center gap-2"
          >
            <span className="truncate font-mono text-sm font-semibold">
              {repoLabel}
            </span>
            <Badge variant="secondary" className="gap-1 font-mono font-normal">
              <GitBranch className="size-3" aria-hidden="true" />
              {repo.main_branch}
            </Badge>
            {isPublic && (
              <Badge variant="outline" className="gap-1 font-normal">
                <Globe className="size-3" aria-hidden="true" />
                {t('groupRepo.panel.publicBadge')}
              </Badge>
            )}
          </h2>
          <p className="text-xs text-muted-foreground">
            {followers.length === 0
              ? t('groupRepo.panel.noFollowers')
              : isPublic
                ? t('groupRepo.panel.followersPublic', {
                    followers: followers.length,
                    total: group.projects.length,
                  })
                : t('groupRepo.panel.followersConnected', {
                    followers: followers.length,
                    total: group.projects.length,
                    branch: repo.main_branch,
                  })}
          </p>
        </div>
        <Button size="sm" onClick={onImport}>
          <Plus className="size-4" />
          {t('groupRepo.panel.addServicesAction')}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label={t('groupRepo.panel.actionsAria')}
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onConnect}>
              {t('groupRepo.panel.changeRepoAction')}
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={() => setConfirmDisconnect(true)}
            >
              {t('groupRepo.panel.disconnectRepoAction')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {connectionMissing && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 border-b bg-destructive/5 px-4 py-2.5 text-sm"
        >
          <AlertTriangle className="size-4 shrink-0 text-destructive" />
          <p className="flex-1">
            {t('groupRepo.panel.connectionMissing', { repo: repoLabel })}
          </p>
          <Button size="sm" variant="outline" onClick={onConnect}>
            {t('groupRepo.panel.connectAgainAction')}
          </Button>
        </div>
      )}
      {drifted.length > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 border-b bg-warning/10 px-4 py-2.5 text-sm"
        >
          <AlertTriangle className="size-4 shrink-0 text-warning" />
          <p className="flex-1">
            {t(
              drifted.length === 1
                ? 'groupRepo.panel.driftedSingle'
                : 'groupRepo.panel.driftedMultiple',
              {
                names: drifted.map((p) => p.name).join(', '),
                repo: repoLabel,
                branch: repo.main_branch,
              }
            )}
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void retry()}
            disabled={reapply.isPending}
          >
            {reapply.isPending
              ? t('groupRepo.panel.applying')
              : t('groupRepo.panel.applyAgain')}
          </Button>
        </div>
      )}

      {group.projects.length === 0 ? (
        <p className="px-4 py-4 text-sm text-muted-foreground">
          {t('groupRepo.panel.noServicesPrefix')}{' '}
          <button
            type="button"
            className="font-medium text-foreground underline"
            onClick={onImport}
          >
            {t('groupRepo.panel.noServicesLink', { repo: repoLabel })}
          </button>{' '}
          {t('groupRepo.panel.noServicesSuffix')}
        </p>
      ) : (
        <ul className="divide-y">
          {group.projects.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-center gap-3 px-4 py-2"
            >
              <ServiceIcon service={p} size="sm" />
              <Link
                to={`/projects/${p.slug}`}
                className="min-w-24 text-sm font-medium hover:underline"
              >
                {p.name}
              </Link>
              <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground">
                {sameRepo(p)
                  ? normalizeDirectory(p.directory) === '.'
                    ? t('groupRepo.panel.repositoryRoot')
                    : normalizeDirectory(p.directory)
                  : p.repo_owner
                    ? `${p.repo_owner}/${p.repo_name}`
                    : t('groupRepo.panel.notDeployedFromGit')}
              </span>
              <MemberStatus
                member={p}
                branch={repo.main_branch}
                sameRepo={sameRepo(p)}
                busy={follow.isPending}
                onFollow={() => void setFollowing(p, true)}
                onUnfollow={() => void setFollowing(p, false)}
              />
            </li>
          ))}
        </ul>
      )}

      <DisconnectRepositoryDialog
        group={group}
        open={confirmDisconnect}
        onOpenChange={setConfirmDisconnect}
      />
    </section>
  )
}

function MemberStatus({
  member,
  branch,
  sameRepo,
  busy,
  onFollow,
  onUnfollow,
}: {
  member: ProjectGroupMemberResponse
  branch: string
  sameRepo: boolean
  busy: boolean
  onFollow: () => void
  onUnfollow: () => void
}) {
  const { t } = useI18n()
  if (member.inherits_repository) {
    return (
      <span className="flex items-center gap-2 text-xs">
        {member.follows_repository === false ? (
          <span className="flex items-center gap-1 text-warning">
            <AlertTriangle className="size-3.5" />{' '}
            {t('groupRepo.panel.memberNotOnBranch', { branch })}
          </span>
        ) : (
          <span className="flex items-center gap-1 text-muted-foreground">
            <Check className="size-3.5" />{' '}
            {t('groupRepo.panel.memberFollowsBranch', { branch })}
          </span>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs"
          disabled={busy}
          onClick={onUnfollow}
        >
          {t('groupRepo.panel.stopFollowingAction')}
        </Button>
      </span>
    )
  }
  // Only a service already built from this repository is offered to follow
  // it; pointing a service with its own repository here would swap the code
  // it deploys, which is not a one-click decision.
  if (sameRepo) {
    return (
      <span className="flex items-center gap-2 text-xs text-muted-foreground">
        {t('groupRepo.panel.memberCustomBranch', {
          branch: member.main_branch,
        })}
        <Button
          variant="outline"
          size="sm"
          className="h-7 px-2 text-xs"
          disabled={busy}
          onClick={onFollow}
        >
          {t('groupRepo.panel.followProjectAction')}
        </Button>
      </span>
    )
  }
  if (member.source_type === 'git') {
    return (
      <span className="text-xs text-muted-foreground">
        {t('groupRepo.panel.memberOwnRepo')}
      </span>
    )
  }
  return (
    <span className="text-xs text-muted-foreground">
      {t('groupRepo.panel.notDeployedFromGit')}
    </span>
  )
}
