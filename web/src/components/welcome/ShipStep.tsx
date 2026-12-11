// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  getAiHarnessStatusOptions,
  getProjectsQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import { getEnvironments, getProjects } from '@/api/client/sdk.gen'
import { Badge } from '@/components/ui/badge'
import { CopyButton } from '@/components/ui/copy-button'
import { problemDetail } from '@/lib/api-problem'
import { Button, Callout } from '@webcasa/ds'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ChoiceList } from './ChoiceList'
import { getLaterReasons, deployAppPrompt } from './onboarding'
import {
  hasLiveEnvironment,
  newProjects,
  projectsBaseline,
  type ProjectsBaseline,
} from './ship'
import { useUpdateOnboarding } from './useOnboarding'
import { useI18n } from '@/i18n'

type Source = 'agent' | 'project'

/**
 * Step 4: your own app live, two ways. The agent connected in step 3 deploys
 * it from a prompt, and the step watches for the project it creates; or the
 * New project page, which already does repositories, templates and images,
 * rather than a second copy of it here.
 */
export function ShipStep() {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const updateOnboarding = useUpdateOnboarding()
  const harness = useQuery(getAiHarnessStatusOptions())
  const agentConnected = harness.data?.status === 'connected'
  // Until the user picks, the agent leads when one is connected.
  const [picked, setPicked] = useState<Source | null>(null)
  const source: Source = picked ?? (agentConnected ? 'agent' : 'project')

  const origin = window.location.origin
  const prompt = deployAppPrompt(origin, locale)

  // The projects created since the step opened. One is only new:
  // projects carry no creator, and another operator may create one
  // meanwhile, so the operator says which is their agent's and the step
  // keeps watching until they do.
  const [before, setBefore] = useState<ProjectsBaseline | null>(null)
  // When this visit began: a list cached by an earlier visit is no
  // baseline, or a project created between the two would count as new.
  const [openedAt] = useState(() => Date.now())
  const projects = useQuery({
    // Its own key: the value carries the response's Date header, the
    // server's clock, which the shared project list does not.
    queryKey: ['welcome', 'ship', 'projects'],
    queryFn: async ({ signal }) => {
      // Newest first: the agent's project has usually not deployed yet,
      // and the default order puts never-deployed projects last, past
      // the first page on an install with many deployed ones.
      const { data, response } = await getProjects({
        query: { page: 1, per_page: 20, sort: 'created' },
        signal,
        throwOnError: true,
      })
      return { list: data.projects, serverDate: response.headers.get('date') }
    },
    refetchInterval: source === 'agent' ? 3000 : false,
  })
  const list = projects.data?.list
  // Recorded once, during render: React's pattern for state derived from
  // the first value of something else, fetched during this visit.
  if (projects.data && projects.dataUpdatedAt >= openedAt && before === null)
    setBefore(projectsBaseline(projects.data.list, projects.data.serverDate))
  const appeared = newProjects(before, list)

  // The app step is done once the project is live; opening one whose
  // deployment failed or has not finished closes the wizard and leaves the
  // step open, as New project does.
  const openCreated = useMutation({
    mutationFn: async (project: { id: number; slug: string }) => {
      const { data } = await getEnvironments({
        path: { project_id: project.id },
        throwOnError: true,
      })
      const live = hasLiveEnvironment(data)
      await updateOnboarding.mutateAsync(
        live ? { done: ['app'], completed: true } : { completed: true }
      )
      await queryClient.invalidateQueries({ queryKey: getProjectsQueryKey() })
      navigate(`/projects/${project.slug}`)
    },
  })
  // Leaving for New project closes the wizard but leaves the step open:
  // nothing is live until that page deploys.
  const goToNewProject = useMutation({
    mutationFn: () => updateOnboarding.mutateAsync({ completed: true }),
    onSuccess: () => navigate('/projects/new'),
  })
  const later = useMutation({
    mutationFn: () =>
      updateOnboarding.mutateAsync({
        later: [{ step: 'app', reason: getLaterReasons(locale).app }],
        completed: true,
      }),
    onSuccess: () => navigate('/projects'),
  })

  const pending =
    openCreated.isPending || goToNewProject.isPending || later.isPending
  const error = openCreated.error ?? goToNewProject.error ?? later.error

  const question = t('welcome.shipQuestion')

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold">{question}</h2>
      <ChoiceList<Source>
        label={question}
        columns={2}
        value={source}
        onChange={setPicked}
        choices={[
          {
            id: 'agent',
            label: t('welcome.shipAgentLabel'),
            detail: t('welcome.shipAgentDetail'),
            badge: agentConnected ? (
              <Badge variant="secondary">{t('welcome.recommended')}</Badge>
            ) : undefined,
            note: agentConnected ? undefined : t('welcome.shipAgentNote'),
          },
          {
            id: 'project',
            label: t('welcome.shipProjectLabel'),
            detail: t('welcome.shipProjectDetail'),
          },
        ]}
      />

      {source === 'agent' && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">{t('welcome.pasteIntoAgent')}</p>
            <CopyButton
              value={prompt}
              minimal
              label={t('welcome.copyPrompt')}
              className="h-8 rounded-md border px-3"
            >
              {t('welcome.copyPrompt')}
            </CopyButton>
          </div>
          <pre
            role="region"
            aria-label={t('welcome.promptAria')}
            tabIndex={0}
            className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-md border bg-muted/40 p-3 font-mono text-xs [overflow-wrap:anywhere]"
          >
            {prompt}
          </pre>
          {appeared.length > 0 ? (
            <div className="space-y-2">
              <p className="text-sm font-medium" id="ship-agent-status">
                {t('welcome.shipAppearedTitle')}
              </p>
              <ul
                className="space-y-2"
                aria-label={t('welcome.shipNewProjectsAria')}
              >
                {appeared.map((p) => (
                  <li
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
                  >
                    <span className="text-sm [overflow-wrap:anywhere]">
                      {p.name}
                    </span>
                    <Button
                      size="sm"
                      busy={
                        openCreated.isPending &&
                        openCreated.variables?.slug === p.slug
                      }
                      busyLabel={t('welcome.opening')}
                      aria-disabled={pending || undefined}
                      onClick={() => !pending && openCreated.mutate(p)}
                      title={t('welcome.openNamed', { name: p.name })}
                      aria-label={t('welcome.openNamed', { name: p.name })}
                    >
                      {t('welcome.open')}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p
              id="ship-agent-status"
              className="text-sm text-muted-foreground"
              role="status"
            >
              {projects.isError
                ? problemDetail(projects.error, t('welcome.shipCheckError'))
                : t('welcome.shipWaiting')}
            </p>
          )}
        </div>
      )}

      {error ? (
        <Callout tone="error" title={t('welcome.thatDidntWork')}>
          {problemDetail(error, t('welcome.tryAgain'))}
        </Callout>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        {source === 'agent' && appeared.length === 0 && (
          <Button aria-disabled aria-describedby="ship-agent-status">
            {t('welcome.openTheProject')}
          </Button>
        )}
        {source === 'project' && (
          <Button
            busy={goToNewProject.isPending}
            busyLabel={t('welcome.opening')}
            aria-disabled={pending || undefined}
            onClick={() => !pending && goToNewProject.mutate()}
          >
            {t('welcome.goToNewProject')}
          </Button>
        )}
        <Button
          variant="ghost"
          busy={later.isPending}
          busyLabel={t('welcome.saving')}
          aria-disabled={pending || undefined}
          onClick={() => !pending && later.mutate()}
        >
          {t('welcome.doThisLater')}
        </Button>
      </div>
    </div>
  )
}
