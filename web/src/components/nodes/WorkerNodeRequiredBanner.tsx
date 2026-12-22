// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { useNodeCapability } from '@/hooks/useNodeCapability'
import {
  canAddWorkerNode,
  canManageSshServers,
  shouldShowWorkerNodeBanner,
  SSH_SERVERS_URL,
  sshServersCount,
  WORKER_NODES_DOCS_URL,
  WORKER_NODES_URL,
} from '@/lib/worker-nodes'
import { useI18n } from '@/i18n'
import { ExternalLink, Network, Terminal } from 'lucide-react'
import { Link } from 'react-router'

export type WorkerNodeBannerContext = 'apps' | 'databases' | 'default'

/**
 * Compact banner telling the operator how workloads can run here.
 *
 * Deliberately not a full-page takeover: the page behind it still lists what
 * already exists, and the platform is one SSH server or `temps join` away
 * from working.
 */
export function WorkerNodeRequiredAlert({
  reason,
  setupPath = WORKER_NODES_URL,
  showSetupAction = true,
  canManageNodes = true,
  sshServersCount: sshCount = 0,
  canManageSsh = false,
  context = 'default',
}: {
  reason?: string | null
  setupPath?: string
  /**
   * Set to false on the Nodes page itself, where the "Add worker node" button
   * would link to the page the user is already reading.
   */
  showSetupAction?: boolean
  /**
   * Whether this user may actually add a node. When false the button is
   * replaced by "Ask an administrator...": the page behind it needs Settings
   * permissions, so linking there would be a dead end.
   */
  canManageNodes?: boolean
  /** Number of registered SSH servers available for agentless app deploys. */
  sshServersCount?: number
  /** Whether this user may manage SSH servers (`/servers/ssh`). */
  canManageSsh?: boolean
  /** Page context so app views stay calm when SSH servers are connected. */
  context?: WorkerNodeBannerContext
}) {
  const { t } = useI18n()
  const isAppsWithSsh = context === 'apps' && sshCount > 0
  const isDatabases = context === 'databases'
  const showWorkerAction = showSetupAction && canManageNodes
  const showSshAction = canManageSsh

  if (isAppsWithSsh) {
    return (
      <Alert variant="default">
        <Terminal className="h-4 w-4" />
        <AlertTitle>{t('workerBanner.sshAppsTitle')}</AlertTitle>
        <AlertDescription>
          <p>{t('workerBanner.sshAppsMessage', { count: sshCount })}</p>
          {!canManageNodes && !canManageSsh && (
            <p className="mt-2 font-medium">{t('workerBanner.askAdmin')}</p>
          )}
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            {showSshAction && (
              <Button asChild size="sm" className="min-h-11 sm:min-h-9">
                <Link to={SSH_SERVERS_URL}>
                  {t('workerBanner.manageSshServers')}
                </Link>
              </Button>
            )}
            {showWorkerAction && (
              <Button
                asChild
                size="sm"
                variant="outline"
                className="min-h-11 sm:min-h-9"
              >
                <Link to={setupPath}>{t('workerBanner.addWorkerNode')}</Link>
              </Button>
            )}
            <Button
              asChild
              size="sm"
              variant="outline"
              className="min-h-11 sm:min-h-9"
            >
              <a
                href={WORKER_NODES_DOCS_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t('workerBanner.learnHow')}
                <ExternalLink className="h-3 w-3" />
              </a>
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    )
  }

  const title = isDatabases
    ? t('workerBanner.databasesTitle')
    : t('workerBanner.title')
  const description = isDatabases
    ? sshCount > 0
      ? t('workerBanner.databasesWithSshMessage', { count: sshCount })
      : reason || t('workerBanner.databasesMessage')
    : reason || t('workerBanner.bothPathsMessage')

  return (
    <Alert variant="warning">
      <Network className="h-4 w-4" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{description}</p>
        {(isDatabases ? !canManageNodes : !canManageNodes && !canManageSsh) && (
          <p className="mt-2 font-medium">{t('workerBanner.askAdmin')}</p>
        )}
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          {showSshAction && !isDatabases && (
            <Button asChild size="sm" className="min-h-11 sm:min-h-9">
              <Link to={SSH_SERVERS_URL}>
                {t('workerBanner.addSshServer')}
              </Link>
            </Button>
          )}
          {showWorkerAction && (
            <Button
              asChild
              size="sm"
              variant={showSshAction && !isDatabases ? 'outline' : 'default'}
              className="min-h-11 sm:min-h-9"
            >
              <Link to={setupPath}>{t('workerBanner.addWorkerNode')}</Link>
            </Button>
          )}
          {showSshAction && isDatabases && (
            <Button
              asChild
              size="sm"
              variant="outline"
              className="min-h-11 sm:min-h-9"
            >
              <Link to={SSH_SERVERS_URL}>
                {sshCount > 0
                  ? t('workerBanner.manageSshServers')
                  : t('workerBanner.addSshServer')}
              </Link>
            </Button>
          )}
          <Button
            asChild
            size="sm"
            variant="outline"
            className="min-h-11 sm:min-h-9"
          >
            <a
              href={WORKER_NODES_DOCS_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('workerBanner.learnHow')}
              <ExternalLink className="h-3 w-3" />
            </a>
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  )
}

/**
 * Self-fetching variant for pages that let a user create a service or deploy.
 * Renders nothing while the capability is unknown or something can already
 * run the work — see `shouldShowWorkerNodeBanner`.
 */
export function WorkerNodeRequiredBanner({
  context = 'default',
}: {
  context?: WorkerNodeBannerContext
} = {}) {
  const { data: capability } = useNodeCapability()

  if (!shouldShowWorkerNodeBanner(capability)) return null

  return (
    <WorkerNodeRequiredAlert
      reason={capability?.reason}
      setupPath={capability?.setup_path || WORKER_NODES_URL}
      canManageNodes={canAddWorkerNode(capability)}
      sshServersCount={sshServersCount(capability)}
      canManageSsh={canManageSshServers(capability)}
      context={context}
    />
  )
}
