// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Project callers on the Internal access card (ADR 101): every other project,
 * each allowed in one click to call this project (or the environment this
 * card is for) from all its environments.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Folder } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDeleteDialog } from '@/components/ui/confirm-delete-dialog'
import { client } from '@/api/client/client.gen'
import { getProjectsOptions } from '@/api/client/@tanstack/react-query.gen'
import type { ProjectResponse } from '@/api/client/types.gen'
import { ServiceIcon } from '@/components/project/ServiceIcon'
import { useDebounce } from '@/hooks/useDebounce'
import { useI18n } from '@/i18n'
import {
  AllowListPager,
  AllowListRows,
  AllowListSection,
  AllowRow,
  GrantLimitsPopover,
  LookupNotice,
} from './InternalAccessAllowList'
import {
  GRANTS_PAGE_SIZE,
  callerState,
  limitedProjectGrant,
  oneClickProjectGrant,
  type CreateInternalAccessGrantRequest,
  type InternalAccessGrantResponse,
} from './internal-access'
import { removalFeedback, useAllowGrant } from './internal-access-hooks'
import {
  isProjectGrantsQuery,
  lookupOf,
  projectGrantsOptions,
  type GrantsLookup,
} from './internal-access-queries'

export function InternalAccessProjectCallers({
  projectId,
  targetName,
  environmentId,
  blockReason,
}: {
  projectId: number
  /** "Orders API", or "Orders API staging" on an environment's card. */
  targetName: string
  environmentId?: number
  blockReason: string | null
}) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const term = useDebounce(search.trim(), 250)
  const projects = useQuery(
    getProjectsOptions({
      query: {
        page,
        per_page: GRANTS_PAGE_SIZE,
        ...(term === '' ? {} : { search: term }),
      },
    })
  )
  const grants = useQuery(projectGrantsOptions(projectId, environmentId))
  const lookup = lookupOf(grants)
  const rows = (projects.data?.projects ?? []).filter(
    (project) => project.id !== projectId
  )
  const onChanged = () =>
    void queryClient.invalidateQueries({
      predicate: isProjectGrantsQuery(projectId),
    })

  return (
    <AllowListSection
      title={t('projectInternalAccess.callers.title')}
      icon={Folder}
      search={search}
      onSearchChange={(value) => {
        setSearch(value)
        setPage(1)
      }}
      searchLabel={t('projectInternalAccess.callers.searchAria')}
    >
      <LookupNotice
        lookup={lookup}
        plural={t('projectInternalAccess.callers.pluralLower')}
      />
      <AllowListRows
        isPending={projects.isPending}
        isError={projects.isError}
        error={projects.error}
        retry={() => void projects.refetch()}
        retrying={projects.isFetching}
        plural={t('projectInternalAccess.callers.title')}
        empty={
          rows.length > 0
            ? null
            : term === ''
              ? t('projectInternalAccess.callers.empty')
              : t('projectInternalAccess.callers.emptySearch', { term })
        }
      >
        {rows.map((project) => (
          <ProjectCallerRow
            key={project.id}
            project={project}
            projectId={projectId}
            targetName={targetName}
            environmentId={environmentId}
            grants={grants.data?.items ?? []}
            lookup={lookup}
            blockReason={blockReason}
            onChanged={onChanged}
          />
        ))}
      </AllowListRows>
      <AllowListPager
        page={page}
        total={projects.data?.total ?? 0}
        onPageChange={setPage}
        ariaLabel={t('projectInternalAccess.callers.pagesAria')}
      />
    </AllowListSection>
  )
}

function ProjectCallerRow({
  project,
  projectId,
  targetName,
  environmentId,
  grants,
  lookup,
  blockReason,
  onChanged,
}: {
  project: ProjectResponse
  projectId: number
  targetName: string
  environmentId?: number
  grants: InternalAccessGrantResponse[]
  lookup: GrantsLookup
  blockReason: string | null
  onChanged: () => void
}) {
  const { t } = useI18n()
  const state = callerState(
    grants,
    (grant) => grant.caller_project_id === project.id,
    environmentId
  )
  const allowMutation = useAllowGrant({
    allow: async (body: CreateInternalAccessGrantRequest) =>
      client.post<InternalAccessGrantResponse, unknown, true>({
        url: '/projects/{project_id}/internal-access',
        path: { project_id: projectId },
        body,
        headers: { 'Content-Type': 'application/json' },
        throwOnError: true,
      }),
    onChanged,
    allowed: t('projectInternalAccess.toast.allowed', {
      caller: project.name,
      target: targetName,
    }),
  })
  const [confirming, setConfirming] = useState(false)
  const removeMutation = useMutation({
    mutationFn: async () => {
      for (const grant of state.removable) {
        await client.delete<unknown, unknown, true>({
          url: '/projects/{project_id}/internal-access/{grant_id}',
          path: { project_id: projectId, grant_id: grant.id },
          throwOnError: true,
        })
      }
    },
    ...removalFeedback(
      onChanged,
      t('projectInternalAccess.toast.removed', {
        caller: project.name,
        target: targetName,
      })
    ),
  })
  return (
    <>
      <AllowRow
        icon={<ServiceIcon service={project} size="xs" />}
        name={project.name}
        state={state}
        lookup={lookup}
        blockReason={blockReason}
        allowing={allowMutation.isPending}
        removing={removeMutation.isPending}
        error={
          allowMutation.isError
            ? allowMutation.error
            : removeMutation.isError
              ? removeMutation.error
              : null
        }
        onAllow={() =>
          allowMutation.mutate(oneClickProjectGrant(project.id, environmentId))
        }
        onRemove={() => setConfirming(true)}
        limits={
          <GrantLimitsPopover
            name={project.name}
            callerProjectId={project.id}
            targetProjectId={projectId}
            targetName={targetName}
            fixedTargetEnvironmentId={environmentId}
            disabled={lookup.state !== 'ready' || allowMutation.isPending}
            pending={allowMutation.isPending}
            onSubmit={(limits) =>
              allowMutation.mutateAsync(limitedProjectGrant(project.id, limits))
            }
          />
        }
      />
      <ConfirmDeleteDialog
        open={confirming}
        onOpenChange={setConfirming}
        resourceType={t('projectInternalAccess.remove.resourceType')}
        resourceName={project.name}
        verb={t('projectInternalAccess.remove.verb')}
        irreversible={false}
        consequences={t('projectInternalAccess.remove.consequences', {
          caller: project.name,
          target: targetName,
        })}
        isPending={removeMutation.isPending}
        onConfirm={() => {
          setConfirming(false)
          removeMutation.mutate()
        }}
      />
    </>
  )
}
