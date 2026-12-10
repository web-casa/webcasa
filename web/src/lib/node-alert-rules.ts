// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Alert rules on a node's resource metrics (CPU, memory, disk).
 *
 * The control plane (node 0) and every worker record the same three
 * percentage gauges, so the same rules apply to both. The allowlist and the
 * bounds mirror the server's validation (`NodeAlertRuleService`), which stays
 * authoritative; checking here only saves the operator a round trip.
 */
import type { NodeCreateAlertRuleRequest } from '@/api/client/types.gen'
import { translate, type TranslateFn, type TranslationKey } from '@/i18n'
import { z } from 'zod'

const defaultT: TranslateFn = (key, vars) => translate('en', key, vars)

export const ALERTABLE_NODE_METRICS = [
  'node.cpu_percent',
  'node.memory_percent',
  'node.disk_percent',
] as const

export type AlertableNodeMetric = (typeof ALERTABLE_NODE_METRICS)[number]

export const NODE_ALERT_METRIC_LABELS: Record<AlertableNodeMetric, string> = {
  'node.cpu_percent': 'CPU usage',
  'node.memory_percent': 'Memory usage',
  'node.disk_percent': 'Disk usage',
}

const NODE_ALERT_METRIC_LABEL_KEYS: Record<
  AlertableNodeMetric,
  TranslationKey
> = {
  'node.cpu_percent': 'nodeAlertRules.metric.cpuPercent',
  'node.memory_percent': 'nodeAlertRules.metric.memoryPercent',
  'node.disk_percent': 'nodeAlertRules.metric.diskPercent',
}

export const NODE_ALERT_COMPARATORS = ['>', '>=', '<', '<='] as const
export const NODE_ALERT_SEVERITIES = ['warning', 'critical'] as const

const NODE_ALERT_SEVERITY_LABEL_KEYS: Record<
  (typeof NODE_ALERT_SEVERITIES)[number],
  TranslationKey
> = {
  warning: 'nodeAlertRules.severity.warning',
  critical: 'nodeAlertRules.severity.critical',
}

/** Longest breach the server accepts, in seconds (one day). */
export const MAX_FOR_DURATION_SECS = 86_400
export const MAX_RULE_NAME_CHARS = 120

export function isAlertableNodeMetric(
  metric: string
): metric is AlertableNodeMetric {
  return (ALERTABLE_NODE_METRICS as readonly string[]).includes(metric)
}

/** Metric label, falling back to the raw metric name for rules we do not edit. */
export function nodeAlertMetricLabel(metric: string): string | undefined {
  return isAlertableNodeMetric(metric)
    ? NODE_ALERT_METRIC_LABELS[metric]
    : undefined
}

/** Localized display label for an alertable node metric (never mutates protocol keys). */
export function getNodeAlertMetricLabel(
  metric: string,
  t?: TranslateFn
): string | undefined {
  if (!isAlertableNodeMetric(metric)) return undefined
  return t
    ? t(NODE_ALERT_METRIC_LABEL_KEYS[metric])
    : NODE_ALERT_METRIC_LABELS[metric]
}

/** Localized display label for a node alert severity (protocol value stays unchanged). */
export function getNodeAlertSeverityLabel(
  severity: string,
  t?: TranslateFn
): string {
  if (severity === 'warning' || severity === 'critical') {
    return t ? t(NODE_ALERT_SEVERITY_LABEL_KEYS[severity]) : severity
  }
  return severity
}

export function createNodeAlertRuleSchema(t: TranslateFn = defaultT) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, t('nodeAlertRules.validation.nameRequired'))
      .max(
        MAX_RULE_NAME_CHARS,
        t('nodeAlertRules.validation.nameMax', { max: MAX_RULE_NAME_CHARS })
      ),
    metric_name: z.enum(ALERTABLE_NODE_METRICS),
    comparator: z.enum(NODE_ALERT_COMPARATORS),
    threshold: z
      .number({ error: t('nodeAlertRules.validation.thresholdNumber') })
      .min(0, t('nodeAlertRules.validation.thresholdRange'))
      .max(100, t('nodeAlertRules.validation.thresholdRange')),
    severity: z.enum(NODE_ALERT_SEVERITIES),
    for_minutes: z
      .number({ error: t('nodeAlertRules.validation.forMinutesNumber') })
      .int(t('nodeAlertRules.validation.forMinutesInt'))
      .min(0, t('nodeAlertRules.validation.forMinutesMin'))
      .max(
        MAX_FOR_DURATION_SECS / 60,
        t('nodeAlertRules.validation.forMinutesMax', {
          max: MAX_FOR_DURATION_SECS / 60,
        })
      ),
  })
}

export const nodeAlertRuleFormSchema = createNodeAlertRuleSchema()

export type NodeAlertRuleFormValues = z.infer<typeof nodeAlertRuleFormSchema>

/** Default rule name for a metric, e.g. "High CPU usage". */
export function defaultRuleName(metric: AlertableNodeMetric): string {
  return `High ${NODE_ALERT_METRIC_LABELS[metric].toLowerCase()}`
}

export type RecommendedNodeAlert = {
  name: string
  metric_name: AlertableNodeMetric
  comparator: '>'
  threshold: number
  severity: 'warning' | 'critical'
  for_duration_secs: number
}

/**
 * A starting point, offered explicitly and never applied on its own. One
 * rule per metric because the server allows one: disk therefore gets the
 * warning, and the critical level is the operator's to add by editing.
 */
export const RECOMMENDED_NODE_ALERTS: readonly RecommendedNodeAlert[] = [
  {
    name: 'High CPU usage',
    metric_name: 'node.cpu_percent',
    comparator: '>',
    threshold: 90,
    severity: 'warning',
    for_duration_secs: 300,
  },
  {
    name: 'High memory usage',
    metric_name: 'node.memory_percent',
    comparator: '>',
    threshold: 90,
    severity: 'warning',
    for_duration_secs: 300,
  },
  {
    name: 'Disk nearly full',
    metric_name: 'node.disk_percent',
    comparator: '>',
    threshold: 85,
    severity: 'warning',
    for_duration_secs: 300,
  },
]

/** Recommendations for metrics that have no rule yet; never duplicates one. */
export function missingRecommendedAlerts(
  existing: ReadonlyArray<{ metric_name: string }>
): RecommendedNodeAlert[] {
  const covered = new Set(existing.map((rule) => rule.metric_name))
  return RECOMMENDED_NODE_ALERTS.filter((r) => !covered.has(r.metric_name))
}

/** Metrics that can still get a rule (the server allows one per metric). */
export function metricsWithoutRule(
  existing: ReadonlyArray<{ metric_name: string }>
): AlertableNodeMetric[] {
  const covered = new Set(existing.map((rule) => rule.metric_name))
  return ALERTABLE_NODE_METRICS.filter((m) => !covered.has(m))
}

/** Rules on the control plane are re-seeded on restart, so only workers' can be deleted. */
export function canDeleteNodeRules(nodeId: number): boolean {
  return nodeId !== 0
}

/**
 * Default disk-health rules every worker gets. A worker with none of them
 * left is seeded again, so the server refuses to delete them; they are
 * disabled instead.
 */
export const DEFAULT_DISK_HEALTH_METRICS = [
  'node.raid_degraded',
  'node.disk_wear_percent',
  'node.disk_media_errors',
] as const

/** Whether this rule can be deleted (rather than only disabled). */
export function canDeleteNodeRule(nodeId: number, metricName: string): boolean {
  return (
    canDeleteNodeRules(nodeId) &&
    !(DEFAULT_DISK_HEALTH_METRICS as readonly string[]).includes(metricName)
  )
}

export function toCreateRequest(
  values: NodeAlertRuleFormValues
): NodeCreateAlertRuleRequest {
  return {
    name: values.name.trim(),
    metric_name: values.metric_name,
    comparator: values.comparator,
    threshold: values.threshold,
    severity: values.severity,
    for_duration_secs: values.for_minutes * 60,
    enabled: true,
  }
}
