// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import {
  AUDIT_LOGS_URL,
  SETTINGS_OVERVIEW_URL,
  isSettingsSidebarRoute,
  setupMenuEntry,
} from './primary-navigation'

describe('settings sidebar swap', () => {
  test('swaps for settings pages and their overview', () => {
    expect(isSettingsSidebarRoute('/settings')).toBe(true)
    expect(isSettingsSidebarRoute(SETTINGS_OVERVIEW_URL)).toBe(true)
    expect(isSettingsSidebarRoute('/settings/security')).toBe(true)
  })

  test('swaps for the audit log, a settings page outside /settings', () => {
    expect(isSettingsSidebarRoute(AUDIT_LOGS_URL)).toBe(true)
    expect(isSettingsSidebarRoute('/audit-logs/12')).toBe(true)
    expect(isSettingsSidebarRoute('/audit-logs-export')).toBe(false)
  })

  test('swaps for the setup checklist, which Settings lists until it is done', () => {
    expect(isSettingsSidebarRoute('/setup')).toBe(true)
    expect(isSettingsSidebarRoute('/setup-wizard')).toBe(false)
  })

  test('Settings lists Setup with its progress, until done or dismissed', () => {
    expect(
      setupMenuEntry({ visible: true, completedCount: 3, totalCount: 9 })
    ).toEqual({ title: 'Setup', url: '/setup', detail: '3/9' })
    expect(
      setupMenuEntry({ visible: false, completedCount: 9, totalCount: 9 })
    ).toBeNull()
  })

  test('keeps the tree on servers and alert channels, which live under /settings', () => {
    for (const path of [
      '/settings/nodes',
      '/settings/nodes/4',
      '/settings/notifications',
      '/settings/notifications/routes/new',
    ])
      expect(isSettingsSidebarRoute(path)).toBe(false)
    // A similar prefix is still a settings page.
    expect(isSettingsSidebarRoute('/settings/nodes-extra')).toBe(true)
  })

  test('swaps for what is set up once, at URLs outside /settings', () => {
    for (const path of [
      '/git-providers',
      '/proxy',
      '/proxy-logs',
      '/setup/ai',
      '/settings/mcp-server',
    ])
      expect(isSettingsSidebarRoute(path)).toBe(true)
  })

  test('does not swap on what the tree holds', () => {
    for (const path of [
      '/projects',
      '/p/shop/databases',
      '/projects/web/deployments',
      '/monitoring/alarms',
      '/storage/4',
      '/domains',
      '/servers/ssh',
      '/monitoring/server',
    ])
      expect(isSettingsSidebarRoute(path)).toBe(false)
  })
})
