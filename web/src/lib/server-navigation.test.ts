// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import {
  ALERTS_AREA,
  ALERTS_URL,
  DATABASES_AREA,
  DOMAINS_AREA,
  SERVER_AREAS,
  SERVER_ENTITIES,
  SERVER_HOME,
  SERVER_NODES,
  SERVER_PAGE,
  SERVER_VIEWS,
  SETTINGS_AREA_GROUPS,
  SIDEBAR_TOP_LEVEL_AREAS,
  areaOwnsPath,
  isProjectsView,
  isServerPage,
  isSettingsArea,
  resolveServerLocation,
} from './server-navigation'

const area = (id: string) => {
  const found = SERVER_AREAS.find((item) => item.id === id)
  if (!found) throw new Error(`area "${id}" is missing`)
  return found
}
const urlsOf = (id: string) => [
  area(id).url,
  ...(area(id).tabs ?? []).map((tab) => tab.url),
]

describe('the server-wide pages', () => {
  test('promotes Projects, Databases, Domains, Alerts, and Server in top-level sidebar order', () => {
    expect(SIDEBAR_TOP_LEVEL_AREAS.map((item) => [item.title, item.url])).toEqual(
      [
        ['Projects', '/projects'],
        ['Databases', '/storage'],
        ['Domains', '/domains'],
        ['Alerts', '/monitoring/alarms'],
        ['Server', '/servers/ssh'],
      ]
    )
    expect(SERVER_HOME.url).toBe('/projects')
    expect(SERVER_ENTITIES.map((item) => [item.title, item.url])).toEqual([
      ['Databases', '/storage'],
      ['Domains', '/domains'],
      ['Server', '/servers/ssh'],
    ])
    expect(SERVER_PAGE.url).toBe('/servers/ssh')
    expect(isServerPage(SERVER_NODES)).toBe(true)
    expect(isServerPage(DATABASES_AREA)).toBe(false)
    expect(isServerPage(DOMAINS_AREA)).toBe(false)
    expect(isServerPage(SERVER_HOME)).toBe(false)
    expect(isServerPage(undefined)).toBe(false)
  })

  test('Alerts is its own top-level area, not a tab of Projects', () => {
    expect(SERVER_VIEWS.map((item) => item.title)).toEqual(['Alerts'])
    expect(SERVER_VIEWS).toEqual([ALERTS_AREA])
    expect(SERVER_ENTITIES).not.toContain(ALERTS_AREA)
    expect(isProjectsView(SERVER_HOME)).toBe(true)
    expect(isProjectsView(ALERTS_AREA)).toBe(false)
    expect(isProjectsView(SERVER_NODES)).toBe(false)
    expect(isProjectsView(undefined)).toBe(false)
  })

  test('what is set up once is a page of Settings, in two groups', () => {
    expect(
      SETTINGS_AREA_GROUPS.map((group) => [
        group.label,
        group.areas.map((item) => item.title),
      ])
    ).toEqual([
      ['Platform', ['Git', 'Proxy']],
      ['AI', ['Connect']],
    ])
    for (const path of [
      '/git-providers/add',
      '/proxy-logs',
      '/settings/mcp-server',
    ])
      expect(isSettingsArea(path)).toBe(true)
    for (const path of ['/projects', '/storage', '/account'])
      expect(isSettingsArea(path)).toBe(false)
  })

  test('has no parent that groups pages by kind, and no catch-all', () => {
    for (const item of SERVER_AREAS) {
      expect(item.title).not.toMatch(
        /^(observe|resources|configure|ai|all tools|tools|more|other|misc)$/i
      )
      for (const url of ['/observe', '/resources', '/ai', '/tools'])
        expect(areaOwnsPath(item, url)).toBe(false)
    }
  })

  test('gives every page one home: no URL or name is listed twice', () => {
    const distinct = SERVER_AREAS.flatMap((item) => [
      ...new Set(urlsOf(item.id)),
    ])
    expect(new Set(distinct).size).toBe(distinct.length)
    const titles = SERVER_AREAS.map((item) => item.title)
    expect(new Set(titles).size).toBe(titles.length)
    const ids = SERVER_AREAS.map((item) => item.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  test('an area with tabs opens on one of them', () => {
    for (const item of SERVER_AREAS) {
      if (!item.tabs) continue
      expect(item.tabs.length).toBeGreaterThan(1)
      expect(item.tabs.map((tab) => tab.url)).toContain(item.url)
    }
  })

  test('every branch of the tree says what to add while it is empty', () => {
    for (const item of [SERVER_HOME, ...SERVER_ENTITIES]) {
      expect(item.add?.href.startsWith('/')).toBe(true)
      expect(item.add?.label.split(' ').length).toBeLessThanOrEqual(3)
    }
  })
})

describe('resolveServerLocation', () => {
  test('a tab URL is its area and the tab', () => {
    const location = resolveServerLocation('/backups')
    expect(location.area?.id).toBe('databases')
    expect(location.tab?.title).toBe('Backups')
  })

  test('a record or a form below an area belongs to it, as no tab', () => {
    for (const path of ['/storage/create', '/storage/12', '/backups/s3/3']) {
      const location = resolveServerLocation(path)
      expect(location.area?.id).toBe('databases')
      expect(location.tab).toBeUndefined()
    }
    expect(resolveServerLocation('/p/storefront/logs').area?.id).toBe(
      'projects'
    )
  })

  test('the longest prefix wins where areas share a path', () => {
    expect(resolveServerLocation('/monitoring/server').area?.id).toBe('servers')
    expect(resolveServerLocation('/monitoring/rules').area?.id).toBe('alerts')
    expect(resolveServerLocation(ALERTS_URL).tab?.title).toBe('Alarms')
    expect(resolveServerLocation('/settings/notifications/new').area?.id).toBe(
      'alerts'
    )
    expect(resolveServerLocation('/settings/nodes/4').area?.id).toBe('servers')
    expect(resolveServerLocation('/settings/mcp-server').area?.id).toBe(
      'connect'
    )
  })

  test('does not match a similar prefix or a page outside the menu', () => {
    expect(resolveServerLocation('/emails')).toEqual({})
    expect(resolveServerLocation('/settings/users')).toEqual({})
    expect(resolveServerLocation('/account')).toEqual({})
    expect(areaOwnsPath(area('alerts'), '/monitoring/server')).toBe(false)
  })
})
