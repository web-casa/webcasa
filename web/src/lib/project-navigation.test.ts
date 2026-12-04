// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'

import {
  PROJECT_NAV_SECTIONS,
  heldSectionOf,
  projectEntityViewOf,
  projectEntityViewsFor,
  projectEnvironmentScope,
  projectLocationFor,
  projectNavSectionsFor,
  projectPageWidth,
  projectTabNamesPage,
  resolveProjectLocation,
} from './project-navigation'

describe("a service's views", () => {
  test('are one list, with no parent grouping them by kind', () => {
    expect(PROJECT_NAV_SECTIONS.map((section) => section.title)).toEqual([
      'Overview',
      'Deployments',
      'Logs',
      'Variables',
      'Schedule',
      'Domains',
      'Databases',
      'Security',
      'Webhooks',
      'Settings',
    ])
    // The former parents are not pages: their sub-paths are the overview's.
    for (const path of ['observe', 'resources', 'configure'])
      expect(resolveProjectLocation(path).section.id).toBe('overview')
  })

  test('names each concept once', () => {
    const titles = PROJECT_NAV_SECTIONS.map((section) => section.title)
    expect(new Set(titles).size).toBe(titles.length)
    const tabs = PROJECT_NAV_SECTIONS.flatMap((section) =>
      section.tabs.flatMap((tab) => [tab, ...(tab.views ?? [])])
    ).map((tab) => tab.title)
    expect(tabs).toContain('Application')
    expect(tabs).toContain('Requests')
    expect(tabs).toContain('Protection')
  })

  test('gives every page one home', () => {
    const urls = PROJECT_NAV_SECTIONS.flatMap((section) =>
      section.tabs.flatMap((tab) =>
        (tab.views ?? [tab]).map((page) => page.url)
      )
    )
    expect(new Set(urls).size).toBe(urls.length)
  })

  test('keeps a section to a few tabs, with the rest one row down', () => {
    const tabsOf = (id: string) =>
      PROJECT_NAV_SECTIONS.find((section) => section.id === id)?.tabs.map(
        (tab) => tab.title
      )
    expect(tabsOf('logs')).toEqual(['Application', 'Requests'])
    expect(tabsOf('access')).toEqual(['Protection', 'Access'])
    expect(tabsOf('deployments')).toEqual([
      'Deployments',
      'Environments',
      'Build',
    ])
    for (const section of PROJECT_NAV_SECTIONS) {
      expect(section.tabs.length).toBeLessThanOrEqual(6)
      for (const tab of section.tabs) {
        if (!tab.views) continue
        // A tab that holds pages opens on the first of them.
        expect(tab.url).toBe(tab.views[0].url)
      }
    }
  })
})

describe('resolveProjectLocation', () => {
  test('maps each section landing page to that section', () => {
    for (const section of PROJECT_NAV_SECTIONS) {
      expect(resolveProjectLocation(section.tabs[0].url).section.id).toBe(
        section.id
      )
    }
  })

  test('prefers the longest prefix across sections', () => {
    const security = resolveProjectLocation('settings/security')
    expect(security.section.id).toBe('access')
    expect(security.tab.title).toBe('Protection')
    const tokens = resolveProjectLocation('settings/deployment-tokens')
    expect(tokens.section.id).toBe('variables')
    expect(tokens.tab.title).toBe('Deploy tokens')
    expect(resolveProjectLocation('settings/general').section.id).toBe(
      'general'
    )
    expect(resolveProjectLocation('settings/cron-jobs/1/2').section.id).toBe(
      'uptime'
    )
  })

  test('keeps detail pages inside their tab', () => {
    expect(resolveProjectLocation('deployments/9').section.id).toBe(
      'deployments'
    )
    expect(
      resolveProjectLocation('environment-variables/3/checks').section.id
    ).toBe('variables')
    expect(resolveProjectLocation('settings/webhooks/5').tab.title).toBe(
      'Integrations'
    )
  })

  test('folds the old build, git and delivery settings into Deployments › Build', () => {
    for (const route of [
      'settings/delivery',
      'connect-repository/connections/1',
      'build-deploy',
    ]) {
      const location = resolveProjectLocation(route)
      expect(location.section.id).toBe('deployments')
      expect(location.tab.title).toBe('Build')
    }
    expect(resolveProjectLocation('environments').tab.title).toBe(
      'Environments'
    )
  })

  test('a single-page tab resolves without a sub-view', () => {
    const logs = resolveProjectLocation('request-logs')
    expect(logs.section.id).toBe('logs')
    expect(logs.tab.title).toBe('Requests')
    expect(logs.view).toBeUndefined()
  })

  test('the environment bar follows the page, not only its section', () => {
    const scopeOf = (route: string) =>
      projectEnvironmentScope(resolveProjectLocation(route))
    expect(scopeOf('deployments')).toBe('all')
    expect(scopeOf('environments')).toBe('single')
    expect(scopeOf('build-deploy')).toBe('single')
    expect(scopeOf('runtime')).toBe('single')
    expect(scopeOf('domains')).toBe('project')
  })

  test('does not match a sibling that only shares a string prefix', () => {
    expect(resolveProjectLocation('settings/securityx').section.id).toBe(
      'general'
    )
  })

  test('falls back to the overview for an unknown path', () => {
    expect(resolveProjectLocation('nope').section.id).toBe('overview')
    expect(resolveProjectLocation('').section.id).toBe('overview')
  })
})

describe('projectNavSectionsFor', () => {
  const titles = (sourceType: string) =>
    projectNavSectionsFor({ source_type: sourceType }).map(
      (section) =>
        `${section.title}: ${section.tabs.map((tab) => tab.title).join(', ')}`
    )

  test('a hosted service gets every view', () => {
    expect(projectNavSectionsFor({ source_type: 'git' })).toBe(
      PROJECT_NAV_SECTIONS
    )
  })

  test('a monitoring-only project keeps only the pages it registers', () => {
    const menu = titles('external')
    expect(menu).toContain('Overview: Overview')
    expect(menu).toContain('Settings: General')
    // Hosting sections disappear entirely, not as empty headings.
    expect(menu.some((entry) => entry.startsWith('Deployments'))).toBe(false)
    expect(menu.some((entry) => entry.startsWith('Variables'))).toBe(false)
    expect(menu.some((entry) => entry.startsWith('Schedule'))).toBe(false)
  })

  test('a monitoring-only project has no domains or databases of its own', () => {
    const ids = projectNavSectionsFor({ source_type: 'external' }).map(
      (section) => section.id
    )
    expect(ids).not.toContain('domains')
    expect(ids).not.toContain('databases')
    expect(ids).toEqual(['overview', 'general'])
  })

  test('projectLocationFor narrows an external project to its registered pages', () => {
    const external = { source_type: 'external' }
    const location = projectLocationFor(external, 'settings/general')
    expect(location.section.tabs.map((tab) => tab.title)).toEqual(['General'])
    expect(location.tab.title).toBe('General')
  })

  test("a monitoring-only project's integrations page highlights Overview", () => {
    expect(resolveProjectLocation('integrations').section.id).toBe('overview')
  })
})

describe('projectEntityViewsFor', () => {
  const hosted = projectEntityViewsFor({ source_type: 'git' })

  test('the views of a service: the everyday five, Settings last', () => {
    expect(hosted.map((view) => view.title)).toEqual([
      'Overview',
      'Deployments',
      'Logs',
      'Variables',
      'Settings',
    ])
  })

  test('an occasional section is a tab of the view answering its question', () => {
    const of = (id: string) => hosted.find((view) => view.id === id)
    expect(of('overview')?.sections.map((section) => section.id)).toEqual([
      'overview',
      'uptime',
      'domains',
      'databases',
    ])
    expect(
      of('overview')?.tabs.map((tab) => [
        tab.title,
        tab.views?.map((page) => page.title),
      ])
    ).toEqual([
      ['Overview', undefined],
      ['Schedule', undefined],
      ['Domains', undefined],
      ['Databases', undefined],
    ])
    expect(of('logs')?.tabs.map((tab) => tab.title)).toEqual([
      'Application',
      'Requests',
    ])
  })

  test('the tour finds a held section by its tab', () => {
    const overview = hosted[0]
    expect(
      overview.tabs.map((tab) => heldSectionOf(overview, tab) ?? null)
    ).toEqual([null, 'uptime', 'domains', 'databases'])
  })

  test('Settings holds what is configured once, its own pages first', () => {
    const settings = hosted[hosted.length - 1]
    expect(settings.id).toBe('general')
    expect(settings.sections.map((section) => section.id)).toEqual([
      'general',
      'access',
      'automation',
    ])
    expect(settings.tabs.map((tab) => tab.title)).toEqual([
      'General',
      'Protection',
      'Access',
      'Integrations',
    ])
  })

  test('every section is behind exactly one tab', () => {
    const behind = hosted.flatMap((view) =>
      view.sections.map((section) => section.id)
    )
    expect([...behind].sort()).toEqual(
      PROJECT_NAV_SECTIONS.map((section) => section.id).sort()
    )
  })

  test('a monitoring-only project keeps a Settings tab with the pages it has', () => {
    const views = projectEntityViewsFor({ source_type: 'external' })
    const settings = views[views.length - 1]
    expect(settings.title).toBe('Settings')
    expect(settings.tabs.map((tab) => tab.title)).toEqual(['General'])
    expect(views.map((view) => view.title)).not.toContain('Deployments')
  })
})

describe('projectTabNamesPage', () => {
  const names = (route: string) =>
    projectTabNamesPage(route, resolveProjectLocation(route))

  test("a tab's own page is named by the tab strip", () => {
    expect(names('deployments')).toBe(true)
    expect(names('environments')).toBe(true)
    expect(names('runtime')).toBe(true)
    expect(names('request-logs')).toBe(true)
    expect(names('settings/security')).toBe(true)
  })

  test('a record below a tab keeps its own title', () => {
    expect(names('deployments/42')).toBe(false)
    expect(names('settings/webhooks/5')).toBe(false)
    expect(names('environment-variables/3/checks')).toBe(false)
  })

  test("a view with one page is named by the service's tabs", () => {
    expect(names('domains')).toBe(true)
    expect(names('storage')).toBe(true)
    expect(names('cron-jobs')).toBe(true)
  })

  test('the Overview names the service, whatever its tab says', () => {
    expect(names('project')).toBe(false)
  })
})

describe('projectEntityViewOf', () => {
  const viewOf = (route: string, sourceType = 'git') => {
    const project = { source_type: sourceType }
    return projectEntityViewOf(project, projectLocationFor(project, route))
  }

  test('a page belongs to the view whose section holds it', () => {
    expect(viewOf('environments')?.title).toBe('Deployments')
    expect(viewOf('cron-jobs')?.title).toBe('Overview')
    expect(viewOf('domains')?.title).toBe('Overview')
    expect(viewOf('storage')?.title).toBe('Overview')
    expect(viewOf('request-logs')?.title).toBe('Logs')
    expect(viewOf('settings/general', 'external')?.title).toBe('Settings')
  })

  test('security, webhooks and the service settings are one Settings view', () => {
    for (const route of [
      'settings/general',
      'settings/security',
      'settings/access',
      'settings/integrations',
    ])
      expect(viewOf(route)?.id).toBe('general')
    expect(viewOf('settings/security')?.tabs.map((tab) => tab.title)).toEqual([
      'General',
      'Protection',
      'Access',
      'Integrations',
    ])
  })
})

describe('projectPageWidth', () => {
  const widthOf = (route: string, search = '') =>
    projectPageWidth(resolveProjectLocation(route), search)

  test('Settings forms are narrow, its tables use the full width', () => {
    const settings = projectEntityViewsFor({ source_type: 'git' }).find(
      (view) => view.title === 'Settings'
    )
    expect(settings).toBeDefined()
    const tables = new Set([
      'environment-variables',
      'settings/variables',
      'settings/deployment-tokens',
      'settings/edge-rules',
      'security',
    ])
    for (const section of settings?.sections ?? []) {
      for (const tab of section.tabs) {
        expect([tab.url, widthOf(tab.url)]).toEqual([
          tab.url,
          tables.has(tab.url) ? 'full' : 'form',
        ])
      }
    }
  })

  test('logs, traces and session replays use the full width', () => {
    expect(widthOf('runtime')).toBe('full')
    expect(widthOf('request-logs')).toBe('full')
    expect(widthOf('traces')).toBe('full')
    expect(widthOf('analytics/replays')).toBe('full')
    expect(widthOf('analytics/replays/abc')).toBe('full')
  })

  test('lists and dashboards use the full width', () => {
    expect(widthOf('deployments')).toBe('full')
    expect(widthOf('project')).toBe('full')
    expect(widthOf('analytics')).toBe('full')
    expect(widthOf('errors')).toBe('full')
  })

  test("an environment's settings view is a form, its dashboard is not", () => {
    expect(widthOf('environments', '?view=settings&env=production')).toBe(
      'form'
    )
    expect(widthOf('environments', '?view=containers')).toBe('full')
    expect(widthOf('environments')).toBe('full')
  })
})

describe('tab icons', () => {
  test('a section and its landing tab share an icon, so the menu and the tabs read as one', () => {
    for (const section of PROJECT_NAV_SECTIONS) {
      expect(section.tabs[0].icon).toBe(section.icon)
    }
  })

  test('no two tabs of a section share an icon', () => {
    for (const section of PROJECT_NAV_SECTIONS) {
      const icons = section.tabs.map((tab) => tab.icon)
      expect(new Set(icons).size).toBe(icons.length)
    }
  })
})
