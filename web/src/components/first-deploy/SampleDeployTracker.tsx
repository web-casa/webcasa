// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { DeploymentResponse, ProjectResponse } from '@/api/client'
import {
  getLastDeploymentOptions,
  getLastDeploymentQueryKey,
  getProjectBySlugOptions,
  getProjectsQueryKey,
  getProjectStatisticsQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import { Button, Callout, Status } from '@temps-sdk/ds'
import { Button as LinkButton } from '@/components/ui/button'
import { CopyButton } from '@/components/ui/copy-button'
import { Skeleton } from '@/components/ui/skeleton'
import { deploymentFailureSummary } from '@/lib/deployment-failure-summary'
import { displayUrl, resolvePrimaryUrl } from '@/lib/deployment-url'
import { selectLastDeployment } from '@/lib/empty-state-selectors'
import {
  FIRST_DEPLOY_PATH,
  SAMPLE_APP,
  firstDeployFailureHint,
  firstDeployPhase,
} from '@/lib/first-deploy'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowRight,
  CircleCheck,
  Database,
  ExternalLink,
  GitBranch,
  Globe,
  LoaderCircle,
  RotateCcw,
  ScrollText,
  type LucideIcon,
} from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { useI18n, type I18nContextValue } from '@/i18n'
import { redeployImage } from './sample-deploy-api'

/** Poll while a deployment runs; give a just-started one a few tries to appear. */
const POLL_INTERVAL_MS = 2000
const MAX_POLLS_WITHOUT_DEPLOYMENT = 5

/**
 * Follows the sample project's latest deployment from "starting" to a live
 * URL, or to an explained failure with a retry. This is the explicit success
 * moment of the first-run path: the URL, and what to do next.
 */
export function SampleDeployTracker({
  projectSlug,
  startError,
}: {
  projectSlug: string
  startError?: string
}) {
  const { t } = useI18n()
  const queryClient = useQueryClient()

  const projectQuery = useQuery({
    ...getProjectBySlugOptions({ path: { slug: projectSlug } }),
    retry: false,
  })
  const project = projectQuery.data

  const deploymentQuery = useQuery({
    ...getLastDeploymentOptions({ path: { id: project?.id ?? 0 } }),
    select: selectLastDeployment,
    enabled: project != null,
    retry: false,
    refetchInterval: (query) => {
      const deployment = query.state.data?.deployment
      if (deployment) {
        return firstDeployPhase(deployment.status) === 'in_progress'
          ? POLL_INTERVAL_MS
          : false
      }
      // `deployment: null` means "nothing deployed yet"; each such answer, and
      // each failed read, counts as one poll of the bounded wait.
      return query.state.dataUpdateCount + query.state.errorUpdateCount <
        MAX_POLLS_WITHOUT_DEPLOYMENT
        ? POLL_INTERVAL_MS
        : false
    },
  })
  const deployment = deploymentQuery.data ?? undefined
  // `useQuery` does not expose the success counter, so read it from the cache.
  // `dataUpdatedAt` is read first so a new answer re-renders this component
  // even when the (still-null) selected data is structurally unchanged. The
  // counter belongs to the cache entry, so another poller of the same project
  // advances it too; that only ever shortens the wait, never extends it.
  const emptyAnswers =
    deploymentQuery.dataUpdatedAt > 0
      ? (queryClient.getQueryState(
          getLastDeploymentQueryKey({ path: { id: project?.id ?? 0 } })
        )?.dataUpdateCount ?? 0)
      : 0
  // The latest read failed and there is nothing cached to show instead.
  const readFailed = deploymentQuery.isError && deployment == null
  const phase = deployment ? firstDeployPhase(deployment.status) : undefined

  // The setup checklist reads "has anything gone live" from the project list;
  // refresh it the moment this deployment completes so it ticks off at once.
  useEffect(() => {
    if (phase === 'succeeded') {
      void queryClient.invalidateQueries({ queryKey: getProjectsQueryKey() })
      void queryClient.invalidateQueries({
        queryKey: getProjectStatisticsQueryKey(),
      })
    }
  }, [phase, queryClient])

  const retry = useMutation({
    mutationFn: (projectId: number) =>
      redeployImage(projectId, SAMPLE_APP.image),
    meta: { errorTitle: t('sampleDeploy.startErrorTitle') },
    onSuccess: async (result) => {
      if (result.status === 'no_environment') {
        toast.error(t('sampleDeploy.noEnvError'))
        return
      }
      toast.success(t('projectDetail.deploymentStarted'))
      if (project) {
        await queryClient.invalidateQueries({
          queryKey: getLastDeploymentQueryKey({ path: { id: project.id } }),
        })
      }
    },
  })

  if (projectQuery.isPending) return <TrackerSkeleton />

  if (projectQuery.isError || !project) {
    return (
      <Callout
        tone="error"
        title={t('sampleDeploy.projectNotFoundTitle', { slug: projectSlug })}
      >
        <p>
          {t('sampleDeploy.projectDeletedLead')}
          <Link className="underline underline-offset-4" to={FIRST_DEPLOY_PATH}>
            {t('sampleDeploy.startNewFirstDeploy')}
          </Link>
          .
        </p>
      </Callout>
    )
  }

  const deployButton = (label: string) => (
    <Button
      busy={retry.isPending}
      busyLabel={t('sampleDeploy.starting')}
      onClick={() => retry.mutate(project.id)}
    >
      <RotateCcw className="size-4" aria-hidden />
      {label}
    </Button>
  )

  if (!deployment) {
    // A deployment started a moment ago may not be visible on the first
    // read; keep waiting through the bounded polls before calling it absent.
    const stillWaiting =
      !startError &&
      !readFailed &&
      emptyAnswers + deploymentQuery.errorUpdateCount <
        MAX_POLLS_WITHOUT_DEPLOYMENT
    if (deploymentQuery.isPending || stillWaiting) {
      return <TrackerSkeleton />
    }
    const hint = firstDeployFailureHint(startError)
    return (
      <TrackerSurface
        project={project}
        status={
          <Status tone="warn" label={t('sampleDeploy.statusNotDeployed')} />
        }
      >
        <Callout
          tone={startError || readFailed ? 'error' : 'warning'}
          title={
            startError
              ? hint.title
              : readFailed
                ? t('sampleDeploy.couldNotReadStatus')
                : t('sampleDeploy.noDeployStartedYet')
          }
        >
          {startError ? (
            <>
              <p className="whitespace-pre-wrap break-words">{startError}</p>
              <p className="mt-2">{hint.remedy}</p>
            </>
          ) : readFailed ? (
            <p>{t('sampleDeploy.readFailedBody')}</p>
          ) : (
            <p>{t('sampleDeploy.existsNothingDeployedBody')}</p>
          )}
        </Callout>
        <div className="flex flex-wrap gap-2">
          {readFailed && (
            <LinkButton
              variant="outline"
              onClick={() => void deploymentQuery.refetch()}
            >
              {t('welcome.checkAgain')}
            </LinkButton>
          )}
          {deployButton(
            startError
              ? t('sampleDeploy.retryDeployment')
              : t('sampleDeploy.deploySampleImage')
          )}
        </div>
      </TrackerSurface>
    )
  }

  if (phase === 'failed') {
    return (
      <FailedDeployment
        project={project}
        deployment={deployment}
        retryButton={deployButton(t('sampleDeploy.retryDeployment'))}
      />
    )
  }

  if (phase === 'succeeded') {
    return <LiveDeployment project={project} deployment={deployment} />
  }

  return (
    <TrackerSurface
      project={project}
      status={
        <Status tone="running" label={t('sampleDeploy.statusDeploying')} />
      }
    >
      <ol className="space-y-3" aria-label={t('sampleDeploy.progressAria')}>
        <ProgressStep done label={t('sampleDeploy.stepProjectCreated')} />
        <ProgressStep
          active
          label={t('sampleDeploy.stepPullingImage', {
            image: SAMPLE_APP.image,
          })}
          detail={t('sampleDeploy.stepPullingDetail')}
        />
        <ProgressStep label={t('sampleDeploy.stepLiveUrl')} />
      </ol>
      <div className="flex flex-wrap gap-2">
        <LinkButton asChild variant="outline">
          <Link to={`/projects/${project.slug}/deployments/${deployment.id}`}>
            <ScrollText className="size-4" aria-hidden />
            {t('sampleDeploy.watchLogs')}
          </Link>
        </LinkButton>
      </div>
    </TrackerSurface>
  )
}

function TrackerSurface({
  project,
  status,
  children,
}: {
  project: ProjectResponse
  status: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section
      aria-labelledby="first-deploy-project"
      className="space-y-5 rounded-lg border bg-card p-5 text-card-foreground"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="first-deploy-project" className="text-lg font-semibold">
          {project.name}
        </h2>
        {status}
      </div>
      {children}
    </section>
  )
}

function ProgressStep({
  label,
  detail,
  done = false,
  active = false,
}: {
  label: string
  detail?: string
  done?: boolean
  active?: boolean
}) {
  const { t } = useI18n()
  const Icon: LucideIcon = done ? CircleCheck : LoaderCircle
  return (
    <li className="flex items-start gap-3">
      {done || active ? (
        <Icon
          className={
            done
              ? 'mt-0.5 size-4 shrink-0 text-success'
              : 'mt-0.5 size-4 shrink-0 animate-spin text-primary motion-reduce:animate-none'
          }
          aria-hidden
        />
      ) : (
        <span
          className="mt-1 size-3 shrink-0 rounded-full border-2 border-muted-foreground/40"
          aria-hidden
        />
      )}
      <div className="min-w-0">
        <p
          className={
            done || active
              ? 'text-sm font-medium'
              : 'text-sm text-muted-foreground'
          }
        >
          {label}
          <span className="sr-only">
            {done
              ? t('sampleDeploy.stepDoneSr')
              : active
                ? t('sampleDeploy.stepInProgressSr')
                : t('sampleDeploy.stepPendingSr')}
          </span>
        </p>
        {detail && (
          <p className="mt-0.5 text-sm text-muted-foreground">{detail}</p>
        )}
      </div>
    </li>
  )
}

function FailedDeployment({
  project,
  deployment,
  retryButton,
}: {
  project: ProjectResponse
  deployment: DeploymentResponse
  retryButton: React.ReactNode
}) {
  const { t } = useI18n()
  const reason = deployment.cancelled_reason ?? ''
  const hint = firstDeployFailureHint(reason)
  const summary = reason ? deploymentFailureSummary(reason).summary : null
  return (
    <TrackerSurface
      project={project}
      status={
        <Status
          tone="error"
          label={
            deployment.status === 'stopped'
              ? t('sampleDeploy.statusStopped')
              : deployment.status === 'cancelled'
                ? t('sampleDeploy.statusCancelled')
                : t('sampleDeploy.statusFailed')
          }
        />
      }
    >
      <Callout tone="error" title={hint.title}>
        {summary && (
          <p className="whitespace-pre-wrap break-words">{summary}</p>
        )}
        <p className={summary ? 'mt-2' : undefined}>{hint.remedy}</p>
      </Callout>
      <div className="flex flex-wrap gap-2">
        {retryButton}
        <LinkButton asChild variant="outline">
          <Link to={`/projects/${project.slug}/deployments/${deployment.id}`}>
            <ScrollText className="size-4" aria-hidden />
            {t('sampleDeploy.openDeploymentLogs')}
          </Link>
        </LinkButton>
      </div>
    </TrackerSurface>
  )
}

interface NextStep {
  key: string
  title: string
  description: string
  href: string
  icon: LucideIcon
}

function nextSteps(
  project: ProjectResponse,
  t: I18nContextValue['t']
): NextStep[] {
  return [
    {
      key: 'domain',
      title: t('sampleDeploy.nextDomainTitle'),
      description: t('sampleDeploy.nextDomainDesc'),
      href: `/projects/${project.slug}/domains`,
      icon: Globe,
    },
    {
      key: 'database',
      title: t('sampleDeploy.nextDatabaseTitle'),
      description: t('sampleDeploy.nextDatabaseDesc'),
      href: '/storage/create',
      icon: Database,
    },
    {
      key: 'git',
      title: t('sampleDeploy.nextGitTitle'),
      description: t('sampleDeploy.nextGitDesc'),
      href: '/git-providers/add',
      icon: GitBranch,
    },
  ]
}

function LiveDeployment({
  project,
  deployment,
}: {
  project: ProjectResponse
  deployment: DeploymentResponse
}) {
  const { t } = useI18n()
  const url = resolvePrimaryUrl(deployment)
  return (
    <TrackerSurface
      project={project}
      status={<Status tone="ok" label={t('sampleDeploy.statusLive')} />}
    >
      <div className="space-y-2">
        <p className="text-sm font-medium">{t('sampleDeploy.firstAppLive')}</p>
        {url ? (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="min-w-0 break-all font-mono text-sm text-primary underline underline-offset-4"
            >
              {displayUrl(url)}
            </a>
            <CopyButton
              value={url}
              minimal
              label={t('sampleDeploy.copyAppUrl')}
            />
            <LinkButton asChild size="sm">
              <a href={url} target="_blank" rel="noopener noreferrer">
                {t('sampleDeploy.openApp')}
                <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </LinkButton>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t('sampleDeploy.noPublicUrlStart')}
            <Link
              className="underline underline-offset-4"
              to={`/projects/${project.slug}/domains`}
            >
              {t('sampleDeploy.noPublicUrlLink')}
            </Link>
            {t('sampleDeploy.noPublicUrlEnd')}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          {t('sampleDeploy.checkedOffStart')}
          <Link className="underline underline-offset-4" to="/setup">
            {t('sampleDeploy.platformSetup')}
          </Link>
          .
        </p>
      </div>

      <div className="space-y-3 border-t pt-4">
        <h3 className="text-sm font-semibold">
          {t('sampleDeploy.nextStepsHeading')}
        </h3>
        <ul className="grid gap-x-6 gap-y-3 md:grid-cols-3">
          {nextSteps(project, t).map((step) => (
            <li key={step.key} className="min-w-0">
              <Link
                to={step.href}
                className="group inline-flex items-center gap-2 text-sm font-medium underline-offset-4 hover:underline"
              >
                <step.icon
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
                {step.title}
                <ArrowRight
                  className="size-3.5 shrink-0 text-muted-foreground"
                  aria-hidden
                />
              </Link>
              <p className="mt-1 text-sm text-muted-foreground">
                {step.description}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap gap-2 border-t pt-4">
        <LinkButton asChild variant="outline">
          <Link to={`/projects/${project.slug}`}>
            {t('sampleDeploy.openProjectButton', { name: project.name })}
          </Link>
        </LinkButton>
        <LinkButton asChild variant="ghost">
          <Link to="/projects/new">{t('sampleDeploy.deployYourOwnApp')}</Link>
        </LinkButton>
      </div>
    </TrackerSurface>
  )
}

function TrackerSkeleton() {
  const { t } = useI18n()
  return (
    <div
      role="status"
      className="space-y-4 rounded-lg border bg-card p-5"
      aria-label={t('sampleDeploy.loadingDeploymentAria')}
      aria-busy="true"
    >
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-4 w-full max-w-md" />
      <Skeleton className="h-4 w-full max-w-sm" />
      <Skeleton className="h-9 w-40" />
    </div>
  )
}
