// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { Clock, Hammer, HeartPulse } from 'lucide-react'
import { createSolarNavIcon } from '@/components/icons/SolarIcon'

const UsersSolarIcon = createSolarNavIcon('users')
const LockSolarIcon = createSolarNavIcon('lock')
const KeySolarIcon = createSolarNavIcon('key')
const HistorySolarIcon = createSolarNavIcon('history')
const ShieldSolarIcon = createSolarNavIcon('shield')
const ShieldCheckSolarIcon = createSolarNavIcon('shieldCheck')
const PulseSolarIcon = createSolarNavIcon('pulse')
const SettingsSolarIcon = createSolarNavIcon('settings')
const RocketSolarIcon = createSolarNavIcon('rocket')
const RouteSolarIcon = createSolarNavIcon('route')
const BoxSolarIcon = createSolarNavIcon('box')
const GlobeSolarIcon = createSolarNavIcon('globe')
const BinarySolarIcon = createSolarNavIcon('binary')
const ChartSolarIcon = createSolarNavIcon('chart')
const DatabaseSolarIcon = createSolarNavIcon('database')
import type { ComponentType, ReactNode } from 'react'
import { createElement, Fragment } from 'react'
import type { ConsoleSettingsNavItem } from '@webcasa/console-kit'
import type { TranslationKey } from '@/i18n'
import { SETTINGS_AREA_GROUPS, areaOwnsPath } from '@/lib/server-navigation'
import { AUDIT_LOGS_URL } from '@/components/dashboard/primary-navigation'

/**
 * Anything renderable as `<Icon className=... />`. Built-in entries use
 * lucide components; extension entries arrive as a `ReactNode` and are
 * adapted by `mergeSettingsNavigationGroups`.
 */
export type SettingsNavigationIcon = ComponentType<{ className?: string }>

/** A page of an entry that holds several, shown as a tab above them. */
export interface SettingsNavigationTab {
  title: string
  url: string
  icon: SettingsNavigationIcon
}

export interface SettingsNavigationItem {
  /** Stable key for rendering. Built-in entries are keyed by url. */
  id?: string
  title: string
  url: string
  icon: SettingsNavigationIcon
  /** One line on what is set here, shown on the Settings overview. */
  description?: string
  /** Optional typed translation key for the overview description (keeps English `description` intact for search & tests). */
  descriptionKey?: TranslationKey
  featureKey?: string
  /** Extra Cmd+K search terms. */
  keywords?: string[]
  /** The entry's pages, when it has more than one. The first is `url`. */
  tabs?: SettingsNavigationTab[]
  /**
   * Set for an entry whose pages are not all below `url` (records, forms and
   * tabs at other paths): whether `pathname` is one of them.
   */
  ownsPath?: (pathname: string) => boolean
}

export interface SettingsNavigationGroup {
  label: string
  items: SettingsNavigationItem[]
}

/**
 * Canonical instance-settings navigation.
 *
 * The Settings sidebar, the Settings overview and Cmd+K all read this
 * registry, so a settings page cannot be visible in one and silently absent
 * from another.
 *
 * It opens with what the platform connects to and what agents may use
 * (Git, email, model providers): set up once, then used from projects, so
 * they are settings and not entries of the sidebar's tree. Their pages keep
 * the URLs they always had (see `lib/server-navigation.ts`).
 *
 * Servers (worker nodes) and notification channels keep their
 * `/settings/...` URLs but are not listed: servers are a branch of the
 * tree, and channels are a tab of Alerts.
 */
const AREA_DESCRIPTION_KEYS: Record<string, TranslationKey> = {
  git: 'settings.desc.git',
  proxy: 'settings.desc.proxy',
  connect: 'settings.desc.aiConnect',
}

export const settingsNavigationGroups: SettingsNavigationGroup[] = [
  ...SETTINGS_AREA_GROUPS.map((group) => ({
    label: group.label,
    items: group.areas.map((area): SettingsNavigationItem => ({
      id: area.id,
      title: area.title,
      url: area.url,
      icon: area.icon,
      description: area.description,
      descriptionKey: AREA_DESCRIPTION_KEYS[area.id],
      featureKey: area.featureKey,
      keywords: area.keywords,
      ownsPath: (pathname) => areaOwnsPath(area, pathname),
    })),
  })),
  {
    label: 'Access',
    items: [
      {
        title: 'Users',
        url: '/settings/users',
        icon: UsersSolarIcon,
        description: 'Who can sign in, and with which role.',
        descriptionKey: 'settings.desc.users',
      },
      {
        title: 'Teams',
        url: '/settings/teams',
        icon: UsersSolarIcon,
        description: 'Group users and scope them to projects.',
        descriptionKey: 'settings.desc.teams',
        featureKey: 'teams',
      },
      {
        title: 'Sign-in',
        url: '/settings/auth',
        icon: LockSolarIcon,
        description: 'Passwords, single sign-on and identity providers.',
        descriptionKey: 'settings.desc.auth',
        keywords: ['authentication', 'oidc', 'sso', 'login', 'identity'],
      },
      {
        title: 'API keys',
        url: '/settings/keys',
        icon: KeySolarIcon,
        description: 'Keys for the CLI, CI and scripts.',
        descriptionKey: 'settings.desc.apiKeys',
        keywords: ['tokens', 'cli', 'automation'],
      },
      {
        title: 'Audit log',
        url: AUDIT_LOGS_URL,
        icon: HistorySolarIcon,
        description: 'Who changed what, and when.',
        descriptionKey: 'settings.desc.auditLog',
        keywords: ['audit logs', 'security', 'activity', 'history'],
      },
    ],
  },
  {
    label: 'Security',
    items: [
      {
        title: 'Security',
        url: '/settings/security',
        icon: ShieldSolarIcon,
        description: 'Who can reach the console, and what Shield blocks.',
        descriptionKey: 'settings.desc.security',
      },
      {
        title: 'Post-Quantum (PQC)',
        url: '/settings/pqc',
        icon: ShieldCheckSolarIcon,
        description:
          'Post-quantum TLS readiness, 2027-03 certificate audit, ACME profiles, and SSH KEX posture.',
        descriptionKey: 'settings.desc.pqc',
        keywords: ['pqc', 'post-quantum', 'ml-kem', 'tls', 'acme', '2027', 'certificate'],
      },
      {
        title: 'AI Approvals',
        url: '/settings/ai-approvals',
        icon: ShieldCheckSolarIcon,
        description:
          'Review and approve guarded AI write requests and remote SSH actions out of band.',
        descriptionKey: 'settings.desc.aiApprovals',
        keywords: ['ai', 'approval', 'mcp', 'guarded', 'ssh', 'safety'],
      },
      {
        title: 'Shield proposals',
        url: '/settings/shield-proposals',
        icon: ShieldCheckSolarIcon,
        description: 'Approve what Shield learned from attacks.',
        descriptionKey: 'settings.desc.shieldProposals',
        keywords: ['learning', 'attackers', 'approve', 'block', 'review'],
      },
      {
        title: 'Rate limiting',
        url: '/settings/rate-limiting',
        icon: PulseSolarIcon,
        description: 'Request limits per IP, and IP access control.',
        descriptionKey: 'settings.desc.rateLimiting',
      },
      {
        title: 'On-demand TLS',
        url: '/settings/on-demand-tls',
        icon: LockSolarIcon,
        description: 'Issue a certificate when a hostname is first requested.',
        descriptionKey: 'settings.desc.onDemandTls',
        keywords: ['certificates', 'https', 'ssl', "let's encrypt", 'acme'],
      },
    ],
  },
  {
    label: 'Instance',
    items: [
      {
        title: 'Instance',
        url: '/settings',
        icon: SettingsSolarIcon,
        description: 'The address of this server and its preview domain.',
        descriptionKey: 'settings.desc.instance',
        keywords: ['platform', 'general', 'external url', 'preview domain'],
      },
      {
        title: 'Version',
        url: '/settings/version',
        icon: RocketSolarIcon,
        description: 'The running version and available updates.',
        descriptionKey: 'settings.desc.version',
        keywords: ['update', 'upgrade', 'release'],
      },
      {
        title: 'Load balancer',
        url: '/settings/load-balancer',
        icon: RouteSolarIcon,
        description: 'Custom routes served by the proxy.',
        descriptionKey: 'settings.desc.loadBalancer',
      },
      {
        title: 'Docker registry',
        url: '/settings/docker-registry',
        icon: BoxSolarIcon,
        description: 'The registry built images are pushed to.',
        descriptionKey: 'settings.desc.dockerRegistry',
      },
      {
        title: 'DNS',
        url: '/settings/dns',
        icon: GlobeSolarIcon,
        description: 'Name resolution for services, and its queries.',
        descriptionKey: 'settings.desc.dns',
        keywords: [
          'cluster dns',
          'resolver',
          'temps.local',
          'nxdomain',
          'servfail',
          'name resolution',
        ],
      },
      {
        title: 'Traefik discovery',
        url: '/settings/traefik-discovery',
        icon: RouteSolarIcon,
        description: 'Route containers that carry Traefik labels.',
        descriptionKey: 'settings.desc.traefikDiscovery',
      },
      {
        title: 'Limits',
        url: '/settings/build-limits',
        icon: BinarySolarIcon,
        description: 'Build resources, request timeouts and health checks.',
        descriptionKey: 'settings.desc.limits',
        keywords: [
          'build limits',
          'request timeouts',
          'service health checks',
          'healthcheck',
          'docker healthcheck',
          'health check interval',
          'database health',
        ],
        tabs: [
          { title: 'Builds', url: '/settings/build-limits', icon: Hammer },
          {
            title: 'Request timeouts',
            url: '/settings/request-timeouts',
            icon: Clock,
          },
          {
            title: 'Health checks',
            url: '/settings/service-healthchecks',
            icon: HeartPulse,
          },
        ],
      },
    ],
  },
  {
    label: 'Data',
    items: [
      {
        title: 'Metrics collection',
        url: '/settings/metrics-monitoring',
        icon: ChartSolarIcon,
        description: 'How metrics are sampled and retained in embedded Turso.',
        descriptionKey: 'settings.desc.metricsCollection',
        keywords: ['metrics monitoring', 'retention', 'sampling'],
      },
      {
        title: 'Disk monitoring',
        url: '/settings/disk-monitoring',
        icon: DatabaseSolarIcon,
        description: 'Warn before a disk fills up.',
        descriptionKey: 'settings.desc.diskMonitoring',
      },
    ],
  },
]

/** The entry, and its tab, whose page `pathname` is. */
export function resolveSettingsTab(
  pathname: string,
  groups: readonly SettingsNavigationGroup[] = settingsNavigationGroups
): { item: SettingsNavigationItem; tab: SettingsNavigationTab } | undefined {
  for (const group of groups) {
    for (const item of group.items) {
      const tab = item.tabs?.find((candidate) => candidate.url === pathname)
      if (tab) return { item, tab }
    }
  }
  return undefined
}

/**
 * A component that renders a fixed node regardless of props. Lets a
 * `ReactNode` icon from an extension satisfy the `SettingsNavigationIcon`
 * component contract the sidebar and Cmd+K render with. Cached per node so
 * repeated merges hand back the same component and React does not remount
 * the icon on every render.
 */
const nodeIconCache = new WeakMap<object, SettingsNavigationIcon>()
function nodeIcon(node: ReactNode): SettingsNavigationIcon {
  if (node !== null && typeof node === 'object') {
    const cached = nodeIconCache.get(node)
    if (cached) return cached
    const Icon = makeNodeIcon(node)
    nodeIconCache.set(node, Icon)
    return Icon
  }
  return makeNodeIcon(node)
}
function makeNodeIcon(node: ReactNode): SettingsNavigationIcon {
  const NodeIcon: SettingsNavigationIcon = () =>
    createElement(Fragment, null, node)
  NodeIcon.displayName = 'SettingsExtensionIcon'
  return NodeIcon
}

/**
 * Merge extension-provided Settings links into the canonical groups.
 *
 * Items whose `group` matches a built-in label are appended to that group
 * after its own entries; any other label becomes a new group after the
 * built-in ones, in first-seen order. Items whose path is not under
 * `/settings/` are dropped, since the sidebar would render them with the
 * wrong nav. Never mutates `groups`.
 */
export function mergeSettingsNavigationGroups(
  groups: readonly SettingsNavigationGroup[],
  extensions: readonly ConsoleSettingsNavItem[] | undefined
): SettingsNavigationGroup[] {
  if (!extensions || extensions.length === 0) return [...groups]
  const merged: SettingsNavigationGroup[] = groups.map((g) => ({
    ...g,
    items: [...g.items],
  }))
  const byLabel = new Map(merged.map((g) => [g.label, g]))
  for (const ext of extensions) {
    if (!ext.path.startsWith('/settings/')) continue
    let group = byLabel.get(ext.group)
    if (!group) {
      group = { label: ext.group, items: [] }
      byLabel.set(ext.group, group)
      merged.push(group)
    }
    group.items.push({
      id: ext.id,
      title: ext.label,
      url: ext.path,
      icon: nodeIcon(ext.icon),
      keywords: ext.keywords,
    })
  }
  return merged
}
