// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, it } from 'bun:test'
import { translate, type TranslateFn } from '@/i18n'
import {
  formatSshApprovalSummary,
  isSshApprovalFailed,
  normalizeSshApprovalSummary,
} from './ssh-approval-format'

const enT: TranslateFn = (key, vars) => translate('en', key, vars)
const zhT: TranslateFn = (key, vars) => translate('zh-CN', key, vars)

describe('ssh-approval-format', () => {
  it('formats nested compose_up summary in English and Chinese', () => {
    const item = {
      action_type: 'compose_up',
      server_name: 'edge-1',
      summary: {
        action_type: 'compose_up',
        compose: {
          project_slug: 'demo-stack',
          service_names: ['web', 'redis'],
        },
      },
    }
    expect(formatSshApprovalSummary(item, enT)).toBe(
      'Start Compose stack on edge-1 (demo-stack: web, redis)'
    )
    expect(formatSshApprovalSummary(item, zhT)).toBe(
      '在 edge-1 上启动 Compose 服务（demo-stack：web, redis）'
    )
  })

  it('formats flat compose_up/down/pull paths cleanly', () => {
    expect(
      formatSshApprovalSummary(
        {
          action_type: 'compose_up',
          server_name: 'edge-1',
          summary: { project_path: '/opt/demo' },
        },
        zhT
      )
    ).toBe('在 edge-1 上启动 Compose 服务（/opt/demo）')

    expect(
      formatSshApprovalSummary(
        {
          action_type: 'compose_down',
          server_name: 'edge-2',
          summary: { project_slug: 'blog' },
        },
        enT
      )
    ).toBe('Stop Compose stack on edge-2 (blog)')

    expect(
      formatSshApprovalSummary(
        {
          action_type: 'compose_pull',
          server_id: 3,
          summary: { compose: { project_slug: 'api' } },
        },
        enT
      )
    ).toBe('Pull Compose images on Server #3 (api)')
  })

  it('formats container_restart and container_logs with tail count', () => {
    expect(
      formatSshApprovalSummary(
        {
          action_type: 'container_restart',
          server_name: 'prod-1',
          summary: { container: 'web' },
        },
        zhT
      )
    ).toBe('在 prod-1 上重启容器 web')

    expect(
      formatSshApprovalSummary(
        {
          action_type: 'container_logs',
          server_name: 'edge-1',
          summary: { container: 'web', tail: 200 },
        },
        zhT
      )
    ).toBe('查看 edge-1 上容器 web 的日志（最近 200 行）')

    expect(
      formatSshApprovalSummary(
        {
          action_type: 'container_logs',
          server_name: 'edge-1',
          summary: { container: 'web' },
        },
        enT
      )
    ).toBe('View logs for container web on edge-1')
  })

  it('falls back cleanly for unknown actions or missing summaries', () => {
    expect(
      formatSshApprovalSummary(
        {
          action_type: 'custom_op',
          server_name: 'edge-1',
          summary: {},
        },
        enT
      )
    ).toBe('Run custom_op on edge-1')
  })

  it('parses summary_json safely and rejects empty or malformed input', () => {
    expect(
      normalizeSshApprovalSummary(null, '{"container":"nginx"}')
    ).toEqual({ container: 'nginx' })
    expect(normalizeSshApprovalSummary({}, '{}')).toBeNull()
    expect(normalizeSshApprovalSummary(null, '{bad json')).toBeNull()
  })

  it('detects failures from status or non-zero exit_code', () => {
    expect(isSshApprovalFailed({ status: 'failed', result: null })).toBe(true)
    expect(
      isSshApprovalFailed({ status: 'executed', result: { exit_code: 1 } })
    ).toBe(true)
    expect(
      isSshApprovalFailed({ status: 'executed', result: { exit_code: 0 } })
    ).toBe(false)
    expect(isSshApprovalFailed({ status: 'pending', result: null })).toBe(false)
  })
})
