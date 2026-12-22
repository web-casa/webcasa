// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import {
  WODENBASE_METRIC_GROUPS,
  WODENBASE_METRIC_LABELS,
  WODENBASE_METRICS,
  WODENBASE_PER_DATABASE_GROUPS,
  formatWodenbaseMetricLabel,
  getWodenbaseMetricGroups,
  getWodenbaseMetricLabel,
  getWodenbasePerDatabaseGroups,
} from './wodenbase-metrics'
import { translate, type TranslateFn } from '@/i18n'

describe('WodenBase metric groups', () => {
  test('uses independent wodenbase.* namespace including native SHOW WB MEMORY metrics', () => {
    expect(WODENBASE_METRIC_GROUPS.length).toBe(5)
    expect(WODENBASE_PER_DATABASE_GROUPS.length).toBe(2)
    for (const metric of WODENBASE_METRICS) {
      expect(metric.startsWith('wodenbase.')).toBe(true)
    }
    const known = new Set(WODENBASE_METRICS)
    for (const required of [
      'wodenbase.controlled_memory_bytes',
      'wodenbase.controlled_memory_limit_bytes',
      'wodenbase.controlled_memory_usage_ratio',
      'wodenbase.process_rss_bytes',
      'wodenbase.query_execution_memory_bytes',
      'wodenbase.buffer_pool_hit_ratio',
      'wodenbase.buffer_pool_size_bytes',
      'wodenbase.buffer_pool_used_bytes',
      'wodenbase.buffer_pool_usage_ratio',
      'wodenbase.buffer_pool_data_bytes',
      'wodenbase.buffer_pool_index_bytes',
      'wodenbase.buffer_pool_vector_bytes',
      'wodenbase.buffer_pool_zone_map_bytes',
      'wodenbase.buffer_pool_read_requests',
      'wodenbase.database_size_bytes',
      'wodenbase.data_size_bytes',
      'wodenbase.index_size_bytes',
      'wodenbase.data_free_bytes',
      'wodenbase.tables',
      'wodenbase.rows_estimated',
    ]) {
      expect(known.has(required)).toBe(true)
    }
  })

  test('every metric is listed once', () => {
    expect(new Set(WODENBASE_METRICS).size).toBe(WODENBASE_METRICS.length)
  })

  test('per-database metrics are kept out of the instance groups', () => {
    const instance = new Set(WODENBASE_METRIC_GROUPS.flatMap((g) => g.metrics))
    for (const metric of WODENBASE_PER_DATABASE_GROUPS.flatMap(
      (g) => g.metrics
    )) {
      expect(instance.has(metric)).toBe(false)
    }
  })

  test('labels cover every collected metric', () => {
    const known = new Set(WODENBASE_METRICS)
    for (const metric of Object.keys(WODENBASE_METRIC_LABELS)) {
      expect(known.has(metric)).toBe(true)
    }
    expect(Object.keys(WODENBASE_METRIC_LABELS).length).toBe(
      WODENBASE_METRICS.length
    )
  })

  test('localizes groups and labels in zh-CN with readable fallback', () => {
    const zhT: TranslateFn = (key, values) => translate('zh-CN', key, values)
    expect(getWodenbaseMetricGroups(zhT).map((g) => g.title)).toEqual([
      '连接',
      '查询与吞吐',
      '事务与行操作',
      '受控内存与缓冲池',
      '网络与运行状态',
    ])
    expect(getWodenbasePerDatabaseGroups(zhT).map((g) => g.title)).toEqual([
      '存储',
      '内容统计',
    ])
    expect(
      getWodenbaseMetricLabel('wodenbase.controlled_memory_usage_ratio', zhT)
    ).toBe('受控内存使用率')
    expect(
      getWodenbaseMetricLabel('wodenbase.buffer_pool_vector_bytes', zhT)
    ).toBe('缓冲池向量页')
    expect(
      getWodenbaseMetricLabel('wodenbase.buffer_pool_zone_map_bytes', zhT)
    ).toBe('缓冲池 Zone Map 页')
    expect(
      getWodenbaseMetricLabel('wodenbase.buffer_pool_read_requests', zhT)
    ).toBe('缓冲池读请求数')
    expect(
      WODENBASE_METRIC_LABELS['wodenbase.buffer_pool_read_requests']
    ).toBe('Buffer Pool Read Requests')
    expect(
      getWodenbaseMetricLabel('wodenbase.unknown_metric', zhT)
    ).toBeUndefined()
    expect(formatWodenbaseMetricLabel('wodenbase.custom_gauge', zhT)).toBe(
      'Custom Gauge'
    )
  })
})
