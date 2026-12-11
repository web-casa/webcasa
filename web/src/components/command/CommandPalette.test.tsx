// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'

import { Command, CommandList } from '@/components/ui/command'
import Fuse from 'fuse.js'

import { CLUSTER_DNS_URL } from '@/lib/worker-nodes'
import { PROJECT_NAV_SECTIONS } from '@/lib/project-navigation'
import {
  CommandPaletteSuggestions,
  indexedMainNavItems,
  indexedSettingsNavItems,
  projectNavItems,
  projectNavItemsFor,
} from './CommandPalette'
import {
  platformSettingNavigationItems,
  settingsPageNavigationItems,
} from '@/lib/command-navigation-catalog'
import { NAV_FUSE_OPTIONS } from './nav-search'

describe('CommandPaletteSuggestions', () => {
  test('renders natural-language prompts as compact command rows', () => {
    const markup = renderToStaticMarkup(
      <Command>
        <CommandList>
          <CommandPaletteSuggestions
            queries={['Show me all projects', 'Open platform monitoring']}
            onSelect={() => undefined}
          />
        </CommandList>
      </Command>
    )

    expect(markup).toContain('Suggested searches')
    expect(markup).toContain('Show me all projects')
    expect(markup).toContain('gap-3 py-2.5')
    expect(markup).not.toContain('uppercase')
    expect(markup).not.toContain('min-h-20')
  })
})

describe('navigation search', () => {
  test('branding searches open the platform response privacy setting', () => {
    const fuse = new Fuse(
      [...settingsPageNavigationItems, ...platformSettingNavigationItems],
      NAV_FUSE_OPTIONS
    )
    for (const query of ['branding', 'response privacy', 'fingerprinting']) {
      const [first] = fuse.search(query)
      expect(first?.item.url).toBe(
        '/settings/security#setting-response-branding'
      )
    }
    expect(
      projectNavItems.some((item) =>
        item.url.includes('setting-response-branding')
      )
    ).toBe(false)
  })

  test('typing "Cluster DNS" finds the Cluster DNS card first', () => {
    const fuse = new Fuse(indexedMainNavItems, NAV_FUSE_OPTIONS)
    const [first] = fuse.search('Cluster DNS')
    expect(first?.item.title).toBe('Cluster DNS')
    expect(first?.item.url).toBe(CLUSTER_DNS_URL)
  })

  test('the setup checklist stays reachable once Settings no longer lists it', () => {
    // It is a settings page, found among them and listed once.
    expect(indexedMainNavItems.some((item) => item.url === '/setup')).toBe(
      false
    )
    const fuse = new Fuse(indexedSettingsNavItems, NAV_FUSE_OPTIONS)
    for (const query of [
      'Finish setting up',
      'platform setup',
      'setup checklist',
    ]) {
      const [first] = fuse.search(query)
      expect(first?.item.url).toBe('/setup')
    }
  })

  test('the card is also found by what it does', () => {
    const fuse = new Fuse(indexedMainNavItems, NAV_FUSE_OPTIONS)
    const urls = fuse.search('temps.local').map((result) => result.item.url)
    expect(urls).toContain(CLUSTER_DNS_URL)
  })

  test('SSH Servers and MCP server are directly searchable while removed 404 entries are absent', () => {
    const allTopLevel = [...indexedMainNavItems, ...indexedSettingsNavItems]
    const allUrls = allTopLevel.map((item) => item.url)

    for (const removedUrl of [
      '/sandboxes',
      '/email',
      '/ai-gateway',
      '/chat',
      '/ai-gateway/usage',
      '/ai-gateway/models',
      '/ai-gateway/limits',
      '/ai-gateway/activity',
      '/settings/plugins',
      '/settings/cloud',
    ]) {
      expect(allUrls).not.toContain(removedUrl)
    }

    expect(allUrls).toContain('/servers/ssh')
    expect(allUrls).toContain('/settings/mcp-server')

    const fuse = new Fuse(allTopLevel, NAV_FUSE_OPTIONS)
    expect(fuse.search('SSH Servers')[0]?.item.url).toBe('/servers/ssh')
    expect(fuse.search('MCP server')[0]?.item.url).toBe('/settings/mcp-server')
  })
})

describe('project pages in the palette', () => {
  test('the Schedule pages carry the icon of their tab', () => {
    const tabs = PROJECT_NAV_SECTIONS.find(
      (section) => section.id === 'uptime'
    )?.tabs
    expect(tabs?.map((tab) => tab.title)).toEqual(['Cron jobs'])
    for (const tab of tabs ?? []) {
      const entry = projectNavItems.find((item) => item.url === tab.url)
      expect({ url: tab.url, icon: entry?.icon }).toEqual({
        url: tab.url,
        icon: tab.icon,
      })
    }
  })

  test('a project finds its Shield protection settings by name and keyword', () => {
    const items = projectNavItemsFor({ source_type: 'git', preset: 'nextjs' })
    const fuse = new Fuse(items, NAV_FUSE_OPTIONS)
    for (const query of ['shield', 'waf']) {
      const [first] = fuse.search(query)
      expect({ query, title: first?.item.title, url: first?.item.url }).toEqual(
        {
          query,
          title: 'Shield',
          url: 'settings/security#shield',
        }
      )
    }
  })
})
