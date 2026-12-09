// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { EnvironmentResponse, ProjectResponse } from '@/api/client'
import {
  getEnvironmentsOptions,
  getEnvironmentsQueryKey,
  getProjectDeploymentsQueryKey,
} from '@/api/client/@tanstack/react-query.gen'
import {
  acceptsSourceArchive,
  canRedeployAnyInPlace,
  redeployCurrentDeployments,
  type RedeployOutcome,
} from '@/lib/service-link-redeploy'
import { useI18n, type TranslateFn } from '@/i18n'
import {
  environmentsAffectedByChange,
  variableChangeRedeployMessage,
  type VariableChangeScope,
} from '@/lib/variable-change-redeploy'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { toast } from 'sonner'

/** Long enough to read the prompt and reach the button. */
const PROMPT_DURATION_MS = 20_000

function localizeSkipReason(reason: string, t: TranslateFn): string {
  switch (reason) {
    case 'its image reference is unknown':
      return t('projectEnvVars.redeploy.skipUnknownImage')
    case 'its static bundle is no longer stored':
      return t('projectEnvVars.redeploy.skipMissingStaticBundle')
    case 'it was deployed from an uploaded archive; upload it again':
      return t('projectEnvVars.redeploy.skipUploadedArchive')
    case 'it has no reusable source to rebuild from':
      return t('projectEnvVars.redeploy.skipNoReusableSource')
    default:
      return reason
  }
}

function summarizeRedeployOutcomes(
  outcomes: RedeployOutcome[],
  t: TranslateFn
): { started: number; message: string } {
  const started = outcomes.filter(
    (outcome) => !outcome.skipped && !outcome.failed
  )
  const skipped = outcomes.filter((outcome) => outcome.skipped)
  const parts: string[] = outcomes
    .filter((o) => o.failed)
    .map((o) =>
      t('projectEnvVars.redeploy.summaryFailed', {
        environment: o.environment,
        reason: o.failed ?? '',
      })
    )
  if (started.length > 0) {
    parts.push(
      started.length === 1
        ? t('projectEnvVars.redeploy.summaryRedeployingOne', {
            environment: started[0].environment,
          })
        : t('projectEnvVars.redeploy.summaryRedeployingOther', {
            count: started.length,
          })
    )
  }
  for (const outcome of skipped) {
    parts.push(
      t('projectEnvVars.redeploy.summarySkipped', {
        environment: outcome.environment,
        reason: localizeSkipReason(outcome.skipped ?? '', t),
      })
    )
  }
  return {
    started: started.length,
    message:
      parts.join(t('projectEnvVars.redeploy.summarySeparator')) ||
      t('projectEnvVars.redeploy.summaryNothing'),
  }
}

/**
 * Confirms a variable or secret change. When an environment the change
 * applies to is running a deployment, the confirmation also says the running
 * app keeps the old value until its next deploy, and offers a Redeploy action
 * that redeploys exactly those environments from their current source.
 */
export function useVariableChangeRedeploy(
  project: Pick<
    ProjectResponse,
    'id' | 'source_type' | 'allow_alternate_sources'
  >
) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const uploadAccepted = acceptsSourceArchive(project)
  return useCallback(
    async (title: string, scope: VariableChangeScope) => {
      let environments: EnvironmentResponse[]
      try {
        // Fresh read: which deployment is live may have changed since the
        // list was loaded, and this runs once per save, not per render.
        environments = await queryClient.fetchQuery({
          ...getEnvironmentsOptions({ path: { project_id: project.id } }),
          staleTime: 0,
        })
      } catch {
        toast.success(title, {
          description: t('projectEnvVars.redeploy.appliesNextDeploy'),
        })
        return
      }
      const targets = environmentsAffectedByChange(environments, scope)
      if (targets.length === 0) {
        // Nothing running uses it yet; the first deployment picks it up.
        toast.success(title)
        return
      }
      if (
        !(await canRedeployAnyInPlace(project.id, project.source_type, targets))
      ) {
        // Every running deployment was uploaded as an archive, which the
        // console cannot rebuild: offering "Redeploy" would end in a refusal,
        // so say what to do instead. A project that takes archives only
        // while Other sources is on, and has it off, would refuse the upload
        // too, so it is told to turn that on first.
        toast.success(title, {
          description: variableChangeRedeployMessage(
            targets,
            false,
            uploadAccepted,
            t
          ),
          duration: PROMPT_DURATION_MS,
        })
        return
      }
      const completed = new Set<number>()
      toast.success(title, {
        description: variableChangeRedeployMessage(targets, true, true, t),
        duration: PROMPT_DURATION_MS,
        action: {
          label: t('projectEnvVars.redeploy.action'),
          onClick: () => {
            redeployCurrentDeployments(
              project.id,
              project.source_type,
              targets,
              undefined,
              completed
            )
              .then((outcomes) => {
                const summary = summarizeRedeployOutcomes(outcomes, t)
                if (summary.started > 0) toast.success(summary.message)
                else toast.warning(summary.message)
                void queryClient.invalidateQueries({
                  queryKey: getProjectDeploymentsQueryKey({
                    path: { id: project.id },
                  }),
                })
                void queryClient.invalidateQueries({
                  queryKey: getEnvironmentsQueryKey({
                    path: { project_id: project.id },
                  }),
                })
              })
              .catch((error: unknown) =>
                toast.error(
                  t('projectEnvVars.redeploy.failedToStart', {
                    reason:
                      (error as { detail?: string })?.detail ??
                      (error instanceof Error
                        ? error.message
                        : t('projectEnvVars.redeploy.unknownError')),
                  })
                )
              )
          },
        },
      })
    },
    [project.id, project.source_type, uploadAccepted, queryClient, t]
  )
}
