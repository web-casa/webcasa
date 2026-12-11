// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

// What an edge node's cache is doing (ADR-119), from its last heartbeat.
// Shown on every worker: one that is not an edge is told what an edge is
// and how to make it one, and an edge whose cache is off is told why.

import { Zap } from 'lucide-react'
import type { ReactNode } from 'react'

import type { NodeInfoResponse } from '@/api/client/types.gen'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CopyButton } from '@/components/ui/copy-button'
import { useI18n } from '@/i18n'
import {
  EDGE_ROLE_COMMAND,
  type EdgeCacheStats,
  edgeCacheRequests,
  edgeCacheServedPercent,
  edgeCacheStats,
  nodeRegion,
} from '@/lib/edge-cache'
import { nodeSchedulingRole } from '@/lib/node-role'
import { formatBytesBinary } from '@/lib/server-monitoring'

const REGION_COMMAND = 'webcasa agent labels set region=us-east'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 space-y-1 text-sm">{children}</dd>
    </div>
  )
}

function Command({ value }: { value: string }) {
  const { t } = useI18n()
  return (
    <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-2 py-1">
      <code className="min-w-0 flex-1 font-mono text-xs [overflow-wrap:anywhere]">
        {value}
      </code>
      <CopyButton
        minimal
        className="h-6 w-6 shrink-0"
        value={value}
        label={t('nodesWorkloads.edgeCache.copyCommand')}
      />
    </div>
  )
}

function Stats({ stats }: { stats: EdgeCacheStats }) {
  const { t, tPlural, formatNumber } = useI18n()
  const stale = stats.staleHits + stats.staleErrorHits
  const percent = edgeCacheServedPercent(stats)
  const requests = edgeCacheRequests(stats)
  const servedText =
    percent === null
      ? t('nodesWorkloads.edgeCache.served.noneYet')
      : tPlural(
          requests,
          'nodesWorkloads.edgeCache.served.ratio.one',
          'nodesWorkloads.edgeCache.served.ratio.other',
          {
            percent: formatNumber(Math.round(percent)),
            formattedCount: formatNumber(requests),
          }
        )

  return (
    <>
      <Row label={t('nodesWorkloads.edgeCache.row.servedFromCache')}>
        <p>{servedText}</p>
        {stats.notStored > 0 && (
          <p className="text-xs text-muted-foreground">
            {tPlural(
              stats.notStored,
              'nodesWorkloads.edgeCache.notStored.one',
              'nodesWorkloads.edgeCache.notStored.other',
              { formattedCount: formatNumber(stats.notStored) }
            )}
          </p>
        )}
      </Row>
      <Row label={t('nodesWorkloads.edgeCache.row.memory')}>
        {tPlural(
          stats.entries,
          'nodesWorkloads.edgeCache.memorySummary.one',
          'nodesWorkloads.edgeCache.memorySummary.other',
          {
            used: formatBytesBinary(stats.bytes),
            capacity: formatBytesBinary(stats.capacityBytes),
            formattedCount: formatNumber(stats.entries),
          }
        )}
      </Row>
      <Row label={t('nodesWorkloads.edgeCache.row.warmedOnDeploy')}>
        <p>
          {tPlural(
            stats.prewarmed,
            'nodesWorkloads.edgeCache.prewarmed.one',
            'nodesWorkloads.edgeCache.prewarmed.other',
            { formattedCount: formatNumber(stats.prewarmed) }
          )}
        </p>
        {stats.prewarmFailed > 0 && (
          <p className="text-xs text-muted-foreground">
            {tPlural(
              stats.prewarmFailed,
              'nodesWorkloads.edgeCache.prewarmFailed.one',
              'nodesWorkloads.edgeCache.prewarmFailed.other',
              { formattedCount: formatNumber(stats.prewarmFailed) }
            )}
          </p>
        )}
      </Row>
      {stale > 0 && (
        <Row label={t('nodesWorkloads.edgeCache.row.servedStale')}>
          <p>
            {tPlural(
              stale,
              'nodesWorkloads.edgeCache.staleCount.one',
              'nodesWorkloads.edgeCache.staleCount.other',
              { formattedCount: formatNumber(stale) }
            )}
          </p>
          {stats.staleErrorHits > 0 && (
            <p className="text-xs text-muted-foreground">
              {t('nodesWorkloads.edgeCache.staleErrorHits', {
                formattedCount: formatNumber(stats.staleErrorHits),
              })}
            </p>
          )}
        </Row>
      )}
      {stats.refreshDropped > 0 && (
        <Row label={t('nodesWorkloads.edgeCache.row.refreshesSkipped')}>
          {tPlural(
            stats.refreshDropped,
            'nodesWorkloads.edgeCache.refreshDropped.one',
            'nodesWorkloads.edgeCache.refreshDropped.other',
            { formattedCount: formatNumber(stats.refreshDropped) }
          )}
        </Row>
      )}
    </>
  )
}

export function EdgeCacheCard({ node }: { node: NodeInfoResponse }) {
  const { t } = useI18n()
  const isEdge =
    nodeSchedulingRole(node.labels) === 'edge' || node.role === 'edge'
  const stats = edgeCacheStats(node.capacity)
  const region = nodeRegion(node.labels)

  return (
    <Card className="shadow-none" id="edge-cache">
      <CardHeader className="px-4 py-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Zap className="h-4 w-4" />
          {t('nodesWorkloads.edgeCache.title')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 px-4 pb-4">
        {!isEdge && (
          <>
            <p className="text-sm text-muted-foreground">
              {t('nodesWorkloads.edgeCache.notEdgeDescription')}
            </p>
            <Command value={EDGE_ROLE_COMMAND} />
          </>
        )}
        {isEdge && (
          <dl className="space-y-3">
            <Row label={t('nodesWorkloads.edgeCache.row.region')}>
              {region ? (
                <span className="font-mono text-xs">{region}</span>
              ) : (
                <>
                  <p className="text-muted-foreground">
                    {t('nodesWorkloads.edgeCache.regionUnset')}
                  </p>
                  <Command value={REGION_COMMAND} />
                </>
              )}
            </Row>
            {stats && <Stats stats={stats} />}
            {!stats && !node.public_ingress_enabled && (
              <Row label={t('nodesWorkloads.edgeCache.row.cache')}>
                {t('nodesWorkloads.edgeCache.cacheOffBefore')}{' '}
                <a
                  href="#public-ingress"
                  className="underline underline-offset-2"
                >
                  {t('nodesWorkloads.edgeCache.openPortsLink')}
                </a>{' '}
                {t('nodesWorkloads.edgeCache.cacheOffAfter')}
              </Row>
            )}
            {!stats && node.public_ingress_enabled && (
              <Row label={t('nodesWorkloads.edgeCache.row.cache')}>
                {t('nodesWorkloads.edgeCache.noReportYet')}
              </Row>
            )}
          </dl>
        )}
      </CardContent>
    </Card>
  )
}
