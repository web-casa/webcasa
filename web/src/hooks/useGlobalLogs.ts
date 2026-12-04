// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { GlobalLogLine, LogLevel } from '@/lib/log-explorer'

export type LogSourceKind = 'all' | 'application' | 'service'

export type FacetField =
  | 'env'
  | 'service'
  | 'level'
  | 'stream'
  | 'project'
  | 'external_service'
  | 'node'
  | 'deploy'
  | 'container'

export interface FacetValue {
  count: number
  value: string
}

export interface GlobalLogSearchRequest {
  attrs?: string[]
  container_ids?: string[]
  cursor?: string | null
  deploy_id?: number | null
  end_time: string
  envs?: string[]
  external_services?: string[]
  levels?: LogLevel[]
  node_ids?: number[]
  page_size?: number | null
  projects?: string[]
  scopes?: string[]
  services?: string[]
  source?: LogSourceKind
  start_time: string
  text?: string | null
}

export interface GlobalLogFacetsResponse {
  external_service_names: Record<string, string>
  facets: Record<string, unknown>
  partial: boolean
  project_names: Record<string, string>
}

export interface AttributeKeysResponse {
  keys: FacetValue[]
}

export interface FacetsAttrsResponse {
  facets: Record<string, unknown>
}

export interface HistogramBucket {
  count: number
  group?: string | null
  ts: string
}

export interface HistogramResponse {
  buckets: HistogramBucket[]
}

export type IngestDropReason = 'lines_per_sec' | 'bytes_per_sec' | string

export interface ThrottledLogSource {
  bytes_per_sec_limit: number
  container_id: string
  deploy_id?: number | null
  dropped_bytes: number
  dropped_lines: number
  env: string
  external_service_id?: number | null
  last_dropped_at: string
  limit_overridden: boolean
  lines_per_sec_limit: number
  node_id?: number | null
  node_name?: string | null
  offered_bytes_per_sec: number
  offered_lines_per_sec: number
  project_id?: number | null
  reason: IngestDropReason
  service: string
  throttled_since: string
}

export interface LogIngestBudgetStatus {
  burst_seconds: number
  bytes_per_sec: number
  lines_per_sec: number
  setup_path: string
  throttled: ThrottledLogSource[]
}

export type GlobalLogFilters = Omit<
  GlobalLogSearchRequest,
  'cursor' | 'page_size'
>

export const GLOBAL_LOG_PAGE_SIZE = 200
export const GLOBAL_LOG_FOLLOW_INTERVAL_MS = 5000

export function useGlobalLogSearch(_filters: GlobalLogFilters, _follow: boolean) {
  const noop = useCallback(() => {}, [])
  return {
    lines: [] as GlobalLogLine[],
    error: null as Error | null,
    isPending: false,
    isFetching: false,
    hasMore: false,
    isLoadingMore: false,
    partial: false,
    scannedBackTo: null as string | null,
    followError: undefined as Error | undefined,
    followedCount: 0,
    loadMore: noop,
    refresh: noop,
    retry: noop,
  }
}

export const EXPLORER_FACET_FIELDS: FacetField[] = [
  'level',
  'project',
  'external_service',
  'env',
  'node',
  'deploy',
]

export function useGlobalLogFacets(
  filters: GlobalLogFilters,
  fields: FacetField[],
  _enabled = true
) {
  return useQuery<GlobalLogFacetsResponse>({
    queryKey: ['global-log-facets', filters, fields],
    queryFn: async () => ({
      external_service_names: {},
      facets: {},
      partial: false,
      project_names: {},
    }),
    enabled: false,
    retry: false,
  })
}

export function facetValues(
  response: GlobalLogFacetsResponse | undefined,
  key: string
): FacetValue[] {
  const values = response?.facets?.[key]
  return Array.isArray(values) ? (values as FacetValue[]) : []
}

export function useGlobalLogCapabilities() {
  return useQuery<{ configured: boolean; reason?: string; setup_path?: string }>({
    queryKey: ['global-log-capabilities'],
    queryFn: async () => ({
      configured: false,
      reason: 'Global log search is not enabled in this build.',
    }),
    enabled: false,
    retry: false,
  })
}

export function useLogIngestBudget() {
  return useQuery<LogIngestBudgetStatus | undefined>({
    queryKey: ['log-ingest-budget'],
    queryFn: async () => undefined,
    enabled: false,
    retry: false,
  })
}

export function useGlobalLogAttributeKeys(
  filters: GlobalLogFilters,
  _enabled = true
) {
  return useQuery<AttributeKeysResponse>({
    queryKey: ['global-log-attribute-keys', filters],
    queryFn: async () => ({ keys: [] }),
    enabled: false,
    retry: false,
  })
}

export function useGlobalLogAttrValues(
  filters: GlobalLogFilters,
  key: string,
  _enabled: boolean
) {
  return useQuery<FacetsAttrsResponse>({
    queryKey: ['global-log-attr-values', filters, key],
    queryFn: async () => ({ facets: {} }),
    enabled: false,
    retry: false,
  })
}

export function attrFacetValues(
  response: FacetsAttrsResponse | undefined,
  key: string
): FacetValue[] {
  const values = response?.facets?.[key]
  return Array.isArray(values) ? values : []
}

export type HistogramGroupBy = '' | 'level' | 'service' | `attr:${string}`

export function useGlobalLogHistogram(
  filters: GlobalLogFilters,
  bucketSecs: number,
  groupBy: HistogramGroupBy,
  _enabled = true
) {
  return useQuery<HistogramResponse>({
    queryKey: ['global-log-histogram', filters, bucketSecs, groupBy],
    queryFn: async () => ({ buckets: [] }),
    enabled: false,
    retry: false,
  })
}

export function histogramBucketSeconds(startIso: string, endIso: string) {
  const spanMs = Math.max(
    1000,
    Date.parse(endIso) - Date.parse(startIso) || 60_000
  )
  const target = spanMs / 90 / 1000
  const steps = [
    1, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 14400, 21600,
    43200, 86400, 172800, 604800,
  ]
  return steps.find((step) => step >= target) ?? steps[steps.length - 1]
}

export type AttrOp = '=' | '!=' | '^=' | '>' | '<'

export function formatAttrPredicate(
  key: string,
  op: AttrOp,
  value: string
): string {
  return `${key}${op}${value}`
}

export function formatAttrExists(key: string): string {
  return `${key}?`
}

export function parseAttrPredicate(
  raw: string
): { key: string; op: AttrOp | '?'; value?: string } | undefined {
  if (raw.endsWith('?')) {
    const key = raw.slice(0, -1)
    return key ? { key, op: '?' } : undefined
  }
  for (const op of ['!=', '^=', '=', '>', '<'] as const) {
    const idx = raw.indexOf(op)
    if (idx > 0) {
      return { key: raw.slice(0, idx), op, value: raw.slice(idx + op.length) }
    }
  }
  return undefined
}
