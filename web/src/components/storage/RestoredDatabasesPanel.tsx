// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Callout } from '@temps-sdk/ds'
import { ChevronDown, Loader2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import {
  getRestoredDatabasesOptions,
  getRestoredDatabasesQueryKey,
  listServiceProjectsQueryKey,
  updateLinkDatabaseMutation,
} from '@/api/client/@tanstack/react-query.gen'
import type { RestoredDatabasesReport } from '@/api/client/types.gen'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useI18n } from '@/i18n'
import { problemDetail } from '@/lib/api-problem'
import { serviceRestoreRunsQuery } from '@/pages/service-restore/restore-queries'
import {
  awaitingRestoredInventory,
  candidateDatabases,
  databaseRole,
  defaultChoice,
  expectedLine,
  missingProjects,
  needsConfirmation,
  restoredSummary,
  RESTORED_INVENTORY_POLL_MS,
  type MissingProject,
} from '@/lib/restored-databases'
import { cn } from '@/lib/utils'

function MissingProjectRow({
  project,
  candidates,
  pending,
  disabled,
  onUse,
}: {
  project: MissingProject
  candidates: string[]
  pending: boolean
  disabled: boolean
  onUse: (project: MissingProject, database: string) => void
}) {
  const { t } = useI18n()
  const [picked, setPicked] = useState<string | null>(null)
  const choice =
    picked && candidates.includes(picked)
      ? picked
      : defaultChoice(project, candidates)
  return (
    <li className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <span className="min-w-0 text-sm [overflow-wrap:anywhere]">
        <Link
          to={`/projects/${project.projectSlug}`}
          className="font-medium underline-offset-2 hover:underline"
        >
          {project.projectName}
        </Link>{' '}
        {t('restoredDbs.missing.notInBackup', {
          expected: expectedLine(project, t),
        })}
      </span>
      {choice ? (
        <span className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {candidates.length > 1 ? (
            <Select
              value={choice}
              onValueChange={setPicked}
              disabled={disabled}
            >
              <SelectTrigger
                className="w-full sm:w-[200px]"
                aria-label={t('restoredDbs.missing.selectAria', {
                  projectName: project.projectName,
                })}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {candidates.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <span className="font-mono text-sm [overflow-wrap:anywhere]">
              {choice}
            </span>
          )}
          <Button
            size="sm"
            disabled={disabled}
            title={t('restoredDbs.missing.useTitle', {
              projectName: project.projectName,
              database: choice,
            })}
            onClick={() => onUse(project, choice)}
          >
            {pending && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
            {t('restoredDbs.missing.useButton')}
          </Button>
        </span>
      ) : (
        <span className="text-xs text-muted-foreground">
          {t('restoredDbs.missing.renameHint')}
        </span>
      )}
    </li>
  )
}

export interface RestoredDatabasesViewProps {
  report: RestoredDatabasesReport
  /** The project whose link is being changed. */
  pendingProjectId?: number | null
  onUse: (project: MissingProject, database: string) => void
}

/** What the latest restore brought back, and links that miss its data. */
export function RestoredDatabasesView({
  report,
  pendingProjectId = null,
  onUse,
}: RestoredDatabasesViewProps) {
  const { t, locale, formatDate } = useI18n()
  const [open, setOpen] = useState(false)
  const projects = missingProjects(report.missing)
  const candidates = candidateDatabases(report)
  const restoredAt =
    formatDate(report.restored_at, 'dateTimeSeconds') || report.restored_at

  return (
    <>
      {projects.length > 0 && (
        <Callout tone="warning" title={t('restoredDbs.missing.calloutTitle')}>
          <ul className="mt-2 space-y-3">
            {projects.map((project) => (
              <MissingProjectRow
                key={project.projectId}
                project={project}
                candidates={candidates}
                pending={pendingProjectId === project.projectId}
                disabled={pendingProjectId !== null}
                onUse={onUse}
              />
            ))}
          </ul>
        </Callout>
      )}
      <Collapsible open={open} onOpenChange={setOpen}>
        <Card>
          <CardHeader className="py-3">
            <CollapsibleTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-2 text-left"
              >
                <CardTitle className="text-sm font-medium">
                  {t('restoredDbs.summary.title', {
                    summary: restoredSummary(report, t, locale),
                  })}
                  <span className="block text-xs font-normal text-muted-foreground sm:ml-2 sm:inline">
                    {restoredAt}
                  </span>
                </CardTitle>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 shrink-0 transition-transform',
                    open && 'rotate-180'
                  )}
                />
              </button>
            </CollapsibleTrigger>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {t('restoredDbs.sections.databases')}
                </p>
                <ul className="space-y-1.5">
                  {report.databases.map((database) => (
                    <li key={database.name} className="text-sm">
                      <span className="font-mono [overflow-wrap:anywhere]">
                        {database.name}
                      </span>
                      <span
                        className={cn(
                          'block text-xs',
                          database.kind === 'unused'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-muted-foreground'
                        )}
                      >
                        {databaseRole(database, t)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {t('restoredDbs.sections.users')}
                </p>
                <ul className="flex flex-wrap gap-1.5">
                  {report.roles.map((role) => (
                    <li key={role.name}>
                      <Badge
                        variant="outline"
                        className="font-mono [overflow-wrap:anywhere]"
                      >
                        {role.name}
                        {role.superuser && (
                          <span className="ml-1 font-sans text-muted-foreground">
                            {t('restoredDbs.sections.superuser')}
                          </span>
                        )}
                      </Badge>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-muted-foreground">
                  {t('restoredDbs.sections.usersPasswordNote')}
                </p>
              </div>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>
    </>
  )
}

/** The report could not be read, and none was read before. */
export function RestoredDatabasesError({
  detail,
  retrying,
  onRetry,
}: {
  detail: string
  retrying: boolean
  onRetry: () => void
}) {
  const { t } = useI18n()
  return (
    <Callout tone="error" title={t('restoredDbs.error.title')}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm [overflow-wrap:anywhere]">{detail}</p>
        <Button
          size="sm"
          variant="outline"
          disabled={retrying}
          onClick={onRetry}
        >
          {retrying && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
          {t('restoredDbs.error.retry')}
        </Button>
      </div>
    </Callout>
  )
}

/**
 * The service page's view of its latest PostgreSQL restore. Renders nothing
 * for other engines, while loading, or once the server says no restore
 * recorded what it brought back. Key it by service, so a confirmation never
 * outlives the service it was opened for.
 */
export function RestoredDatabasesPanel({
  serviceId,
  serviceType,
}: {
  serviceId: number
  serviceType: string
}) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState<{
    project: MissingProject
    database: string
  } | null>(null)
  const options = { path: { id: serviceId } }
  const isPostgres = serviceType === 'postgres'
  // Shared with the restore banner, which follows a running restore.
  const runs = useQuery({
    ...serviceRestoreRunsQuery(serviceId),
    enabled: isPostgres,
  })
  const reportQuery = useQuery({
    ...getRestoredDatabasesOptions(options),
    enabled: isPostgres,
    // A restore that just finished records its databases a moment later.
    refetchInterval: (query) =>
      awaitingRestoredInventory(runs.data, query.state.data?.report, Date.now())
        ? RESTORED_INVENTORY_POLL_MS
        : false,
  })
  const update = useMutation({
    ...updateLinkDatabaseMutation(),
    onSuccess: (link) => {
      toast.success(
        t('restoredDbs.toast.linkUpdated', {
          projectSlug: link.project.slug,
          database: link.custom_database_name ?? '',
        }),
        {
          action: {
            label: t('restoredDbs.toast.openProject'),
            onClick: () => {
              void navigate(`/projects/${link.project.slug}`)
            },
          },
        }
      )
      void queryClient.invalidateQueries({
        queryKey: getRestoredDatabasesQueryKey(options),
      })
      void queryClient.invalidateQueries({
        queryKey: listServiceProjectsQueryKey(options),
      })
    },
    onError: (error) => {
      toast.error(problemDetail(error, t('restoredDbs.toast.linkUpdateFailed')))
    },
  })

  const report = reportQuery.data?.report
  if (!report) {
    if (!isPostgres || !reportQuery.isError) return null
    return (
      <RestoredDatabasesError
        detail={problemDetail(
          reportQuery.error,
          t('restoredDbs.error.listFailed')
        )}
        retrying={reportQuery.isFetching}
        onRetry={() => void reportQuery.refetch()}
      />
    )
  }

  const apply = (project: MissingProject, database: string) => {
    update.mutate({
      path: { id: serviceId, project_id: project.projectId },
      body: {
        database_provisioning_mode: 'custom',
        custom_database_name: database,
      },
    })
  }

  return (
    <>
      <RestoredDatabasesView
        report={report}
        pendingProjectId={
          update.isPending ? (update.variables?.path.project_id ?? null) : null
        }
        onUse={(project, database) =>
          needsConfirmation(project)
            ? setConfirming({ project, database })
            : apply(project, database)
        }
      />
      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => {
          if (!open) setConfirming(null)
        }}
        title={
          confirming
            ? t('restoredDbs.confirm.title', {
                projectName: confirming.project.projectName,
                database: confirming.database,
              })
            : ''
        }
        description={
          confirming
            ? t('restoredDbs.confirm.description', {
                environments: confirming.project.environmentNames.join(
                  t('restoredDbs.expected.listSeparator')
                ),
                database: confirming.database,
              })
            : ''
        }
        confirmLabel={t('restoredDbs.confirm.confirmLabel')}
        onConfirm={() => {
          if (confirming) apply(confirming.project, confirming.database)
          setConfirming(null)
        }}
      />
    </>
  )
}
