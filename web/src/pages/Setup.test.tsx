// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { expect, test } from 'bun:test'
import { translate } from '@/i18n'
import type { ActivationSignals } from '@/hooks/useActivationSignals'
import { buildRecommendations } from './Setup'

const BASE_SIGNALS: ActivationSignals = {
  aiHarnessConfigured: false,
  mcpServerEnabled: false,
  gitConnected: true,
  wildcardDomainReady: true,
  appsReachable: true,
  appsReachTemps: true,
  hasProject: true,
  firstDeploySucceeded: true,
  externalUrlSet: false,
  notificationsConfigured: false,
  hasDatabase: true,
  backupsConfigured: false,
  dnsProviderConnected: false,
  teamInvited: true,
  unreadable: {
    externalUrl: false,
    dnsProviders: false,
    team: false,
    controlPlaneReach: false,
  },
  isLoaded: true,
  completedCount: 5,
  totalCount: 10,
}

test('Setup recommendations never point to /ai-gateway and recommend MCP + SSH servers with bilingual copy', () => {
  const enRecs = buildRecommendations(BASE_SIGNALS, (key, vars) =>
    translate('en', key, vars)
  )
  const hrefs = enRecs.map((r) => r.href)
  expect(hrefs).not.toContain('/ai-gateway')
  expect(hrefs).toContain('/settings/mcp-server')
  expect(hrefs).toContain('/servers/ssh')
  expect(hrefs).toContain('/backups')
  expect(hrefs).toContain('/settings#external-url')
  expect(enRecs.find((r) => r.key === 'external-url')?.body).not.toContain(
    'send telemetry'
  )

  const zhRecs = buildRecommendations(BASE_SIGNALS, (key, vars) =>
    translate('zh-CN', key, vars)
  )
  expect(zhRecs.find((r) => r.key === 'mcp-server')?.title).toBe(
    '连接 MCP AI 运维助手'
  )
  expect(zhRecs.find((r) => r.key === 'ssh-servers')?.title).toBe(
    '接入无 Agent SSH 服务器'
  )
})

test('Setup external-url recommendation agrees with appsReachTemps for localhost and valid URLs', () => {
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate('en', key, vars)

  // Set to localhost => appsReachTemps is false => still recommend configuring external-url
  const localhostRecs = buildRecommendations(
    { ...BASE_SIGNALS, externalUrlSet: true, appsReachTemps: false },
    t
  )
  expect(localhostRecs.map((r) => r.key)).toContain('external-url')

  // Valid external URL and reachable => no external-url recommendation
  const healthyRecs = buildRecommendations(
    { ...BASE_SIGNALS, externalUrlSet: true, appsReachTemps: true },
    t
  )
  expect(healthyRecs.map((r) => r.key)).not.toContain('external-url')

  // External URL is set, but control-plane-reach check failed/unreadable => do not falsely prompt
  const unreadableReachRecs = buildRecommendations(
    {
      ...BASE_SIGNALS,
      externalUrlSet: true,
      appsReachTemps: false,
      unreadable: { ...BASE_SIGNALS.unreadable, controlPlaneReach: true },
    },
    t
  )
  expect(unreadableReachRecs.map((r) => r.key)).not.toContain('external-url')

  // External URL is NOT set and control-plane-reach is unreadable => still prompt to set it
  const unsetUnreadableReachRecs = buildRecommendations(
    {
      ...BASE_SIGNALS,
      externalUrlSet: false,
      appsReachTemps: false,
      unreadable: { ...BASE_SIGNALS.unreadable, controlPlaneReach: true },
    },
    t
  )
  expect(unsetUnreadableReachRecs.map((r) => r.key)).toContain('external-url')
})
