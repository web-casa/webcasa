// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Activity, Settings } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { useI18n } from '@/i18n'
import { formatAge } from '@/lib/server-monitoring'

/**
 * Shown on the Server page when the metrics store answered but holds no node
 * sample in the selected window, in place of five usage cards and charts that would each repeat
 * a bare "no samples" caption. It says what is missing (the sampler has not
 * written a point), when to expect one, and where collection is configured.
 */
export function NoNodeSamplesState({
  range,
  scrapeInterval,
  settingsPath,
  nodeKind = 'control-plane',
}: {
  /** The selected window ("1h", "24h", ...). */
  range: string
  /** Seconds between samples, from the monitoring settings. */
  scrapeInterval: number
  settingsPath: string
  /**
   * Whose samples are missing. A worker has no sampler of its own: its agent
   * reports capacity with every heartbeat and the control plane stores it.
   */
  nodeKind?: 'control-plane' | 'worker'
}) {
  const { t } = useI18n()
  const worker = nodeKind === 'worker'
  return (
    <div className="rounded-lg border bg-card text-card-foreground">
      <EmptyState
        size="compact"
        icon={Activity}
        title={
          worker
            ? t('noNodeSamples.worker.title')
            : t('noNodeSamples.controlPlane.title')
        }
        description={
          worker
            ? t('noNodeSamples.worker.description', { range })
            : t('noNodeSamples.controlPlane.description', {
                range,
                interval: formatAge(scrapeInterval),
              })
        }
        action={
          <Button asChild variant="outline" size="sm">
            <Link to={settingsPath}>
              <Settings className="mr-2 size-4" />
              {t('noNodeSamples.action')}
            </Link>
          </Button>
        }
      />
    </div>
  )
}
