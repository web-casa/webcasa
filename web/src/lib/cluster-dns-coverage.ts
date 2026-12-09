// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * A container's nameservers are fixed when it is created, so turning Cluster
 * DNS on reaches new containers only. Applications already running keep
 * Docker's embedded DNS and cannot resolve `*.temps.local` names until they
 * are redeployed. The server lists them in `GET /cluster/dns/status`; these
 * helpers describe and redeploy them.
 */

import type {
  ClusterDnsStatusResponse,
  DeploymentWithoutResolver,
  ResolverCoverageHost,
} from '@/api/client'
import { getProject } from '@/api/client/sdk.gen'
import { translate, type TranslateFn } from '@/i18n'
import { redeployDeployment, sdkRedeployApi } from '@/lib/service-link-redeploy'

const defaultT: TranslateFn = (key, values) => translate('en', key, values)

export type CoverageApi = typeof sdkRedeployApi & {
  getProject: typeof getProject
}

export const sdkCoverageApi: CoverageApi = { ...sdkRedeployApi, getProject }

/** The applications of one project that run without the resolver. */
export function withoutResolverForProject(
  status: ClusterDnsStatusResponse | undefined,
  projectId: number
): DeploymentWithoutResolver[] {
  if (!status?.cluster_dns_enabled) return []
  return (status.deployments_without_resolver ?? []).filter(
    (entry) => entry.project_id === projectId
  )
}

/** "the control plane", "worker-a", "worker-a and worker-b", … */
export function hostsLabel(
  hosts: ResolverCoverageHost[],
  t: TranslateFn = defaultT
): string {
  const names = hosts.map((host) =>
    host.node_id == null
      ? t('settingsClusterDns.hosts.controlPlane')
      : host.node_name
  )
  if (names.length <= 1)
    return names[0] ?? t('settingsClusterDns.hosts.unknown')
  return t('settingsClusterDns.hosts.listJoin', {
    items: names.slice(0, -1).join(t('settingsClusterDns.hosts.comma')),
    last: names[names.length - 1],
  })
}

/** Why the listed environments need a redeploy, in one sentence each. */
export function staleBannerMessage(
  environments: string[],
  t: TranslateFn = defaultT
): string {
  if (environments.length === 1) {
    return t('settingsClusterDns.staleBanner.single', {
      environment: environments[0],
    })
  }
  const joined = t('settingsClusterDns.hosts.listJoin', {
    items: environments.slice(0, -1).join(t('settingsClusterDns.hosts.comma')),
    last: environments[environments.length - 1],
  })
  return t('settingsClusterDns.staleBanner.multiple', {
    environments: joined,
  })
}

/**
 * Redeploy an application's current deployment from the same source, so its
 * new containers get the resolver. Resolves to why it could not be
 * redeployed, or `undefined` once it was started.
 */
export async function redeployWithoutResolver(
  entry: DeploymentWithoutResolver,
  api: CoverageApi = sdkCoverageApi
): Promise<string | undefined> {
  const [{ data: project }, { data: deployment }] = await Promise.all([
    api.getProject({ path: { id: entry.project_id }, throwOnError: true }),
    api.getDeployment({
      path: {
        project_id: entry.project_id,
        deployment_id: entry.deployment_id,
      },
      throwOnError: true,
    }),
  ])
  return redeployDeployment(
    api,
    entry.project_id,
    project.source_type,
    deployment
  )
}
