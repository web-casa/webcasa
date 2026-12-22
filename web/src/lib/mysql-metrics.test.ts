// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import { MARIADB_METRICS } from './mariadb-metrics'
import {
  MYSQL_FLAG_METRICS,
  MYSQL_METRIC_GROUPS,
  MYSQL_METRIC_LABELS,
  MYSQL_METRICS,
  MYSQL_PER_DATABASE_GROUPS,
  formatMysqlMetricLabel,
  getMysqlMetricGroups,
  getMysqlMetricLabel,
  getMysqlPerDatabaseGroups,
} from './mysql-metrics'
import { translate, type TranslateFn } from '@/i18n'

describe('MySQL metric groups', () => {
  test('uses independent mysql.* namespace symmetric with MariaDB', () => {
    expect(MYSQL_METRICS.length).toBe(MARIADB_METRICS.length)
    for (const metric of MYSQL_METRICS) {
      expect(metric.startsWith('mysql.')).toBe(true)
    }
    expect(MYSQL_METRICS).toEqual(
      MARIADB_METRICS.map((m) => m.replace(/^mariadb\./, 'mysql.'))
    )
  })

  test('every metric is listed once', () => {
    expect(new Set(MYSQL_METRICS).size).toBe(MYSQL_METRICS.length)
  })

  test('per-schema metrics are kept out of the instance groups', () => {
    const instance = new Set(MYSQL_METRIC_GROUPS.flatMap((g) => g.metrics))
    for (const metric of MYSQL_PER_DATABASE_GROUPS.flatMap((g) => g.metrics)) {
      expect(instance.has(metric)).toBe(false)
    }
  })

  test('labels and flags only name collected metrics', () => {
    const known = new Set(MYSQL_METRICS)
    for (const metric of [
      ...Object.keys(MYSQL_METRIC_LABELS),
      ...MYSQL_FLAG_METRICS,
    ]) {
      expect(known.has(metric)).toBe(true)
    }
    expect(Object.keys(MYSQL_METRIC_LABELS).length).toBe(MYSQL_METRICS.length)
    expect(MYSQL_FLAG_METRICS.has('mysql.replica_io_running')).toBe(true)
    expect(MYSQL_FLAG_METRICS.has('mysql.replica_sql_running')).toBe(true)
    expect(new Set(MYSQL_METRICS).has('mysql.buffer_pool_read_requests')).toBe(
      true
    )
    expect(MYSQL_METRIC_LABELS['mysql.buffer_pool_read_requests']).toBe(
      'Buffer Pool Read Requests'
    )
  })

  test('localizes groups and labels in zh-CN with readable fallback', () => {
    const zhT: TranslateFn = (key, values) => translate('zh-CN', key, values)
    expect(getMysqlMetricGroups(zhT)[0]?.title).toBe('连接')
    expect(getMysqlPerDatabaseGroups(zhT)[0]?.title).toBe('存储')
    expect(getMysqlMetricLabel('mysql.buffer_pool_hit_ratio', zhT)).toBe(
      '缓冲池命中率'
    )
    expect(getMysqlMetricLabel('mysql.buffer_pool_read_requests', zhT)).toBe(
      '缓冲池读请求数'
    )
    expect(getMysqlMetricLabel('mysql.unknown_metric', zhT)).toBeUndefined()
    expect(formatMysqlMetricLabel('mysql.custom_counter', zhT)).toBe(
      'Custom Counter'
    )
  })
})
