// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

/**
 * Every server-wide page, and where it lives.
 *
 * The sidebar is a tree of what the user owns (`lib/entity-tree.ts`): its
 * projects, each with its services and the databases they use, then one
 * Server row. Data is not an entry of it. What is seen across every project
 * (logs, errors, traces, analytics, alerts) is a tab of the Projects page;
 * every record of the server (its nodes, databases and domains) is a tab of
 * the Server page; what is set up once and then used from those things
 * (Git, email, model providers) is a page of Settings.
 *
 * Every page has exactly one home here. The tree, the tab strips, the
 * Settings menu and the command palette all read this one list, so they
 * cannot disagree.
 */

import {
  ListChecks,
  Send,
  SlidersHorizontal,
  ToggleRight,
  Waypoints,
  type LucideIcon,
} from 'lucide-react'
import type { PageWidth } from '@webcasa/ds'
import { createSolarNavIcon } from '@/components/icons/SolarIcon'

const ProjectsSolarIcon = createSolarNavIcon('projects')
const BellSolarIcon = createSolarNavIcon('bell')
const ServersSolarIcon = createSolarNavIcon('servers')
const ServerSquareSolarIcon = createSolarNavIcon('serverSquare')
const TerminalSolarIcon = createSolarNavIcon('terminal')
const BinarySolarIcon = createSolarNavIcon('binary')
const DatabaseSolarIcon = createSolarNavIcon('database')
const BackupsSolarIcon = createSolarNavIcon('cloudStorage')
const GlobeSolarIcon = createSolarNavIcon('globe')
const ShieldCheckSolarIcon = createSolarNavIcon('shieldCheck')
const CloudUploadSolarIcon = createSolarNavIcon('cloudUpload')
const RouteSolarIcon = createSolarNavIcon('route')
const GitSolarIcon = createSolarNavIcon('codeSquare')
const PulseSolarIcon = createSolarNavIcon('pulse')
const McpSolarIcon = createSolarNavIcon('mcp')
const StarsSolarIcon = createSolarNavIcon('stars')

/** The Alerts area opens on what is firing. */
export const ALERTS_URL = '/monitoring/alarms'

/**
 * Notification providers and routes. The page keeps its `/settings` URL,
 * which the server and many pages link to, and is a tab of Alerts.
 */
export const NOTIFICATION_CHANNELS_URL = '/settings/notifications'

export interface ServerNavTab {
  title: string
  icon: LucideIcon
  url: string
  /** How wide the tab's page is; the strip is laid out to match. */
  width?: PageWidth
  featureKey?: string
}

export interface ServerNavArea {
  id: string
  title: string
  icon: LucideIcon
  /** The area's landing page. */
  url: string
  /** One line on what the area is for. */
  description: string
  keywords?: string[]
  featureKey?: string
  /**
   * Path prefixes that belong to the area besides its tabs (record and form
   * pages). The area's own URL and its tabs' URLs always count.
   */
  prefixes?: string[]
  /** Prefixes below `prefixes` that belong to another area. */
  except?: string[]
  /** The area's pages, as a strip above them. One page needs none. */
  tabs?: ServerNavTab[]
  /**
   * For a branch of the tree: what to offer while it lists nothing. The
   * label is a button's, a verb and a noun.
   */
  add?: { label: string; href: string }
}

/** The first entry, and the page `/` opens. */
export const SERVER_HOME: ServerNavArea = {
  id: 'projects',
  title: 'Projects',
  icon: ProjectsSolarIcon,
  url: '/projects',
  description: 'Deploy and operate applications.',
  keywords: ['apps', 'deployments', 'sites', 'services'],
  prefixes: ['/p'],
  add: { label: 'Create service', href: '/projects/new' },
}

/**
 * What is seen across every project: the tabs of the Projects page.
 */
export const SERVER_VIEWS: ServerNavArea[] = [
  {
    id: 'alerts',
    title: 'Alerts',
    icon: BellSolarIcon,
    url: ALERTS_URL,
    description: 'What is firing, the rules behind it and where it is sent.',
    keywords: ['monitoring', 'alarms', 'health', 'notifications'],
    featureKey: 'alerts-metric-alerts',
    prefixes: ['/monitoring', NOTIFICATION_CHANNELS_URL],
    except: ['/monitoring/server'],
    tabs: [
      { title: 'Alarms', icon: BellSolarIcon, url: ALERTS_URL },
      { title: 'Rules', icon: ListChecks, url: '/monitoring/rules' },
      { title: 'Events', icon: ToggleRight, url: '/monitoring/alerts' },
      { title: 'Channels', icon: Send, url: NOTIFICATION_CHANNELS_URL },
      {
        title: 'Preferences',
        icon: SlidersHorizontal,
        url: '/monitoring/notifications',
      },
    ],
  },
]

const SERVER_NODES: ServerNavArea = {
  id: 'servers',
  title: 'Nodes',
  icon: ServersSolarIcon,
  url: '/settings/nodes',
  description: 'The machines that build and run your services.',
  add: { label: 'Add server', href: '/settings/nodes' },
  keywords: [
    'servers',
    'worker nodes',
    'cpu',
    'memory',
    'disk',
    'docker',
    'host',
  ],
  tabs: [
    {
      title: 'Nodes',
      icon: ServerSquareSolarIcon,
      url: '/settings/nodes',
      featureKey: 'multi-node-worker-join',
    },
    { title: 'SSH Servers', icon: TerminalSolarIcon, url: '/servers/ssh' },
    { title: 'This server', icon: BinarySolarIcon, url: '/monitoring/server' },
  ],
}

/**
 * Every record of the server, whichever project uses it: the tabs of the
 * Server page. A project lists the databases its services use, and a
 * service its custom domains; these lists are for the admin who needs all
 * of them, and are where a record no project uses is found.
 */
export const SERVER_ENTITIES: ServerNavArea[] = [
  SERVER_NODES,
  {
    id: 'databases',
    title: 'Databases',
    icon: DatabaseSolarIcon,
    url: '/storage',
    description:
      'Managed databases (Postgres, MariaDB, MongoDB, Redis) and backups.',
    keywords: ['postgres', 'mariadb', 'mongodb', 'redis', 'storage', 'restore'],
    add: { label: 'Add database', href: '/storage/create' },
    tabs: [
      { title: 'Databases', icon: DatabaseSolarIcon, url: '/storage' },
      { title: 'Backups', icon: BackupsSolarIcon, url: '/backups' },
    ],
  },
  {
    id: 'domains',
    title: 'Domains',
    icon: GlobeSolarIcon,
    url: '/domains',
    description: 'Hostnames, their certificates and how they are served.',
    keywords: ['hostname', 'dns', 'tls', 'ssl', 'https', 'cdn'],
    add: { label: 'Add domain', href: '/domains/add' },
    tabs: [
      { title: 'Domains', icon: GlobeSolarIcon, url: '/domains' },
      {
        title: 'Certificates',
        icon: ShieldCheckSolarIcon,
        url: '/certificates',
      },
      {
        title: 'DNS providers',
        icon: CloudUploadSolarIcon,
        url: '/dns-providers',
      },
      { title: 'Delivery', icon: RouteSolarIcon, url: '/delivery-profiles' },
    ],
  },
]

/**
 * The Server row of the tree, below the projects. It opens on the nodes,
 * the machines everything else runs on.
 */
export const SERVER_PAGE = {
  title: 'Server',
  icon: ServersSolarIcon,
  url: SERVER_NODES.url,
} as const

/**
 * Set up once and then used from the things above, so they are pages of
 * Settings: what the platform connects to, and what agents may use.
 */
export const SETTINGS_AREA_GROUPS: { label: string; areas: ServerNavArea[] }[] =
  [
    {
      label: 'Platform',
      areas: [
        {
          id: 'git',
          title: 'Git',
          icon: GitSolarIcon,
          url: '/git-providers',
          description: 'The source providers services deploy from.',
          keywords: ['github', 'gitlab', 'providers', 'source', 'repository'],
        },
        {
          id: 'proxy',
          title: 'Proxy',
          icon: PulseSolarIcon,
          url: '/proxy',
          description: 'Traffic through the reverse proxy, request by request.',
          keywords: ['traffic', 'requests', 'http', 'proxy logs'],
          tabs: [
            { title: 'Traffic', icon: PulseSolarIcon, url: '/proxy' },
            { title: 'Requests', icon: Waypoints, url: '/proxy-logs' },
          ],
        },
      ],
    },
    {
      label: 'AI',
      areas: [
        {
          id: 'connect',
          title: 'Connect',
          icon: McpSolarIcon,
          url: '/setup/ai',
          description: 'Let your own coding agent operate this server via MCP.',
          keywords: [
            'mcp',
            'model context protocol',
            'claude',
            'cursor',
            'codex',
            'skill',
            'api key',
            'agent',
            'harness',
          ],
          tabs: [
            {
              title: 'Agent',
              icon: StarsSolarIcon,
              url: '/setup/ai',
              width: 'form',
            },
            {
              title: 'MCP server',
              icon: McpSolarIcon,
              url: '/settings/mcp-server',
              width: 'form',
            },
          ],
        },
      ],
    },
  ]

export const SETTINGS_AREAS: ServerNavArea[] = SETTINGS_AREA_GROUPS.flatMap(
  (group) => group.areas
)

export const SERVER_AREAS: ServerNavArea[] = [
  SERVER_HOME,
  ...SERVER_VIEWS,
  ...SERVER_ENTITIES,
  ...SETTINGS_AREAS,
]

function isPathOrChild(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`)
}

/** Every URL prefix that belongs to `area`. */
function areaPrefixes(area: ServerNavArea): string[] {
  return [
    area.url,
    ...(area.tabs ?? []).map((tab) => tab.url),
    ...(area.prefixes ?? []),
  ]
}

/** Whether `pathname` is one of `area`'s pages. */
export function areaOwnsPath(area: ServerNavArea, pathname: string): boolean {
  if (area.except?.some((prefix) => isPathOrChild(pathname, prefix)))
    return false
  return areaPrefixes(area).some((prefix) => isPathOrChild(pathname, prefix))
}

export interface ServerNavLocation {
  /** The area the page belongs to. */
  area?: ServerNavArea
  /** The area's tab the page is, when the page is a tab's own. */
  tab?: ServerNavTab
}

/**
 * The area a server-wide URL belongs to. The one with the longest matching
 * prefix wins, so `/monitoring/server` is the server's, not Alerts'.
 */
export function resolveServerLocation(pathname: string): ServerNavLocation {
  let best: { area: ServerNavArea; length: number } | undefined
  for (const area of SERVER_AREAS) {
    if (area.except?.some((prefix) => isPathOrChild(pathname, prefix))) continue
    for (const prefix of areaPrefixes(area)) {
      if (
        isPathOrChild(pathname, prefix) &&
        (!best || prefix.length > best.length)
      )
        best = { area, length: prefix.length }
    }
  }
  if (!best) return {}
  const { area } = best
  return { area, tab: area.tabs?.find((tab) => tab.url === pathname) }
}

/** Whether `area` is the Projects page or one of its tabs. */
export function isProjectsView(area: ServerNavArea | undefined): boolean {
  return (
    area !== undefined && (area === SERVER_HOME || SERVER_VIEWS.includes(area))
  )
}

/** Whether `pathname` is one of the pages listed in Settings. */
export function isSettingsArea(pathname: string): boolean {
  const { area } = resolveServerLocation(pathname)
  return area !== undefined && SETTINGS_AREAS.includes(area)
}

/** Whether `area` is a tab of the Server page. */
export function isServerPage(area: ServerNavArea | undefined): boolean {
  return area !== undefined && SERVER_ENTITIES.includes(area)
}
