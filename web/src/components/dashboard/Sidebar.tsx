// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  useConsoleExtensions,
  type ConsoleNavItem,
} from '@webcasa/console-kit'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import {
  ArrowLeft,
  BadgeCheck,
  ChevronsUpDown,
  Check,
  LogOut,
  Monitor,
  Moon,
  Sun,
} from 'lucide-react'

import { WebCasaMark } from '@/components/brand/WebCasaMark'
import { createSolarNavIcon, SolarIcon } from '@/components/icons/SolarIcon'

const SettingsSolarIcon = createSolarNavIcon('settings')
const OverviewSolarIcon = createSolarNavIcon('widget')
const ChecklistSolarIcon = createSolarNavIcon('checklist')
import { LanguageMenuSub } from '@/components/i18n/LanguageSwitcher'
import { useAuth } from '@/contexts/AuthContext'
import { useI18n } from '@/i18n'
import { useGettingStarted } from '@/hooks/useGettingStarted'
import { SIDEBAR_HELP_LINKS } from '@/lib/support'
import {
  SETTINGS_OVERVIEW_URL,
  isSettingsSidebarRoute,
  setupMenuEntry,
} from './primary-navigation'
import { EntityTree } from '@/components/navigation/EntityTree'
import { cn } from '@/lib/utils'
import { type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import { useTheme } from 'next-themes'
import { FeatureMaturityBadge } from '@/components/feature-maturity/FeatureMaturityBadge'
import {
  resolveSettingsTab,
  type SettingsNavigationIcon,
} from '@/components/settings/settings-navigation'
import { useSettingsGroups } from '@/components/settings/use-settings-groups'

function NavPlugins({
  items,
}: {
  items: { title: string; url: string; icon: LucideIcon }[]
}) {
  const location = useLocation()
  const { isMinimal, isMobile, setOpenMobile } = useSidebar()
  const { t } = useI18n()

  if (items.length === 0) return null

  return (
    <SidebarGroup
      className={
        isMinimal && !isMobile ? '' : 'group-data-[collapsible=icon]:hidden'
      }
    >
      <SidebarGroupLabel className={isMinimal && !isMobile ? 'hidden' : ''}>
        {t('nav.installedPlugins')}
      </SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => {
          const isActive =
            location.pathname === item.url ||
            (location.pathname.startsWith(item.url + '/') &&
              !items.some(
                (other) =>
                  other.url !== item.url &&
                  other.url.startsWith(item.url + '/') &&
                  (location.pathname === other.url ||
                    location.pathname.startsWith(other.url + '/'))
              ))
          return (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton
                asChild
                tooltip={isMinimal && !isMobile ? item.title : undefined}
                className={cn(
                  'justify-center',
                  (!isMinimal || isMobile) && 'justify-start',
                  isActive &&
                    'wc-nav-active bg-sidebar-accent text-sidebar-accent-foreground'
                )}
              >
                <Link to={item.url} onClick={() => setOpenMobile(false)}>
                  <item.icon />
                  {(!isMinimal || isMobile) && <span>{item.title}</span>}
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}

// Command palette trigger pinned at the top of the sidebar.
// Styled like Vercel's sidebar Find input: bordered, full-width, with a
// keyboard-hint badge on the right.
function NavCommandTrigger() {
  const { isMinimal, isMobile } = useSidebar()
  const { t } = useI18n()
  const compact = isMinimal && !isMobile
  const triggerCommand = () => {
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'k', metaKey: true })
    )
  }
  if (compact) {
    return (
      <SidebarGroup className="pb-0">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip={t('nav.findTooltip')}
              onClick={triggerCommand}
              className="justify-center text-muted-foreground hover:text-foreground"
            >
              <SolarIcon name="search" size={17} />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroup>
    )
  }
  return (
    <SidebarGroup className="pb-0">
      <button
        type="button"
        onClick={triggerCommand}
        className="flex min-h-8.5 w-full items-center gap-2 rounded-[9px] border border-sidebar-border bg-sidebar-accent px-2.5 py-1.5 text-sm text-muted-foreground shadow-2xs transition-colors hover:border-sidebar-ring/45 hover:text-foreground"
      >
        <SolarIcon name="search" size={15} className="text-sidebar-primary" />
        <span className="min-w-0 flex-1 truncate text-left text-[13px]">
          {t('nav.findPlaceholder')}
        </span>
        <kbd className="shrink-0 rounded-[5px] border border-sidebar-border bg-muted px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
          ⌘K
        </kbd>
      </button>
    </SidebarGroup>
  )
}

export default function AppSidebar() {
  const { isMinimal, isMobile, setOpenMobile } = useSidebar()
  const { t, tLabel } = useI18n()
  const location = useLocation()

  // The phone sidebar is a sheet over the page. Only a few links close it
  // themselves, so without this a tap on any other destination navigates
  // underneath a still-open sheet and the new page looks like it didn't load.
  useEffect(() => {
    setOpenMobile(false)
  }, [location.pathname, setOpenMobile])
  const { logoBadge, logoText, logoIcon } = useConsoleExtensions()

  const pluginItems: { title: string; url: string; icon: LucideIcon }[] = []

  // One menu everywhere: the tree of what the user owns, which opens to the
  // project, service, database, domain or server shown. Only Settings swaps
  // it for its own list of pages (back → the tree).
  const settingsMode = isSettingsSidebarRoute(location.pathname)

  // Override: user pressed Back from the settings swap; show DefaultNav
  // only for that exact navigation. Keyed on `location.key` rather than
  // pathname — a Link back to the very same URL (clicking "Settings" again
  // right after backing out of it) still produces a new history entry with
  // a new key, so the override correctly drops and the swap re-triggers.
  const [forceDefaultKey, setForceDefaultKey] = useState<string | null>(null)
  const forceDefault = forceDefaultKey === location.key

  const compact = isMinimal && !isMobile

  const showDefault = forceDefault || !settingsMode

  return (
    <Sidebar>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <Link
              to="/"
              aria-label={compact ? t('nav.homeAria') : undefined}
              onClick={() => setOpenMobile(false)}
              className={cn(
                'flex items-center gap-2.5 rounded-lg px-1.5 py-1 transition-colors hover:bg-sidebar-accent/60',
                compact && 'justify-center px-0'
              )}
            >
              <div
                className={cn(
                  'flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg',
                  compact && 'size-7'
                )}
              >
                {logoIcon ?? (
                  <WebCasaMark className={cn('size-8', compact && 'size-7')} />
                )}
              </div>
              {!compact && (
                <div className="grid min-w-0 flex-1 text-left text-sm leading-tight">
                  <span className="flex items-center gap-1.5 truncate text-[16px] font-semibold tracking-[-0.02em] text-sidebar-foreground">
                    {logoText ?? 'Web.Casa'}
                    {logoBadge}
                  </span>
                  <span className="truncate font-mono text-[11px] tabular-nums text-muted-foreground">
                    {import.meta.env.TEMPS_VERSION}
                  </span>
                </div>
              )}
            </Link>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavCommandTrigger />
        {showDefault ? (
          <DefaultNav pluginItems={pluginItems} />
        ) : (
          <SettingsNav onBack={() => setForceDefaultKey(location.key)} />
        )}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          {SIDEBAR_HELP_LINKS.map((link) => {
            const label = tLabel(link.label)
            return (
              <SidebarMenuItem key={link.id}>
                <SidebarMenuButton
                  asChild
                  tooltip={label}
                  className={compact ? 'justify-center' : 'justify-start'}
                >
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t('nav.opensInNewTab', { label })}
                  >
                    <link.icon aria-hidden="true" />
                    {!compact && <span>{label}</span>}
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  )
}

/**
 * Reusable labeled nav section used by variants 2-4.
 * Mirrors NavObserve styling so it inherits hover/active states.
 */
function NavSection({
  label,
  items,
  siblingUrls,
}: {
  /** Absent for entries that stand above the groups. */
  label?: string
  items: {
    id?: string
    title: string
    url: string
    icon: SettingsNavigationIcon
    activeWhen?: (pathname: string) => boolean
    featureKey?: string
    /** A short count beside the title, such as steps done. */
    detail?: string
  }[]
  // URLs of items in OTHER sections that share the sidebar. Used so a
  // parent-like url (e.g. `/settings`) doesn't light up when a more
  // specific sibling (`/settings/keys`) in a different section matches.
  siblingUrls?: string[]
}) {
  const location = useLocation()
  const { isMinimal, isMobile, setOpenMobile } = useSidebar()
  const { tLabel } = useI18n()
  const compact = isMinimal && !isMobile
  const allUrls = useMemo(
    () => [...items.map((i) => i.url), ...(siblingUrls ?? [])],
    [items, siblingUrls]
  )
  // Active = the single longest url (across this section + siblings)
  // that is either an exact match or a path-prefix of the current
  // pathname. Keeps only the most specific match highlighted.
  const activeUrl = useMemo(
    () =>
      allUrls
        .filter(
          (url) =>
            location.pathname === url || location.pathname.startsWith(url + '/')
        )
        .reduce<string | null>(
          (best, url) =>
            best === null || url.length > best.length ? url : best,
          null
        ),
    [allUrls, location.pathname]
  )
  return (
    <SidebarGroup
      className={compact ? '' : 'group-data-[collapsible=icon]:hidden'}
    >
      {label && (
        <SidebarGroupLabel className={compact ? 'hidden' : ''}>
          {tLabel(label)}
        </SidebarGroupLabel>
      )}
      <SidebarMenu>
        {items.map((item) => {
          const isActive =
            item.activeWhen?.(location.pathname) ?? item.url === activeUrl
          const title = tLabel(item.title)
          return (
            <SidebarMenuItem key={item.id ?? item.url}>
              <SidebarMenuButton
                asChild
                tooltip={compact ? title : undefined}
                className={cn(
                  compact ? 'justify-center' : 'justify-start',
                  isActive &&
                    'wc-nav-active bg-sidebar-accent text-sidebar-accent-foreground'
                )}
              >
                <Link to={item.url} onClick={() => setOpenMobile(false)}>
                  <item.icon />
                  {!compact && (
                    <span className="min-w-0 flex-1 truncate">{title}</span>
                  )}
                  {!compact && item.detail && (
                    <span className="ml-auto shrink-0 text-xs tabular-nums text-muted-foreground">
                      {item.detail}
                    </span>
                  )}
                  {!compact && (
                    <FeatureMaturityBadge
                      featureKey={item.featureKey}
                      compact
                    />
                  )}
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}

/** Light / Dark / System, nested under the account menu. */
function ThemeSubmenu() {
  const { theme, setTheme } = useTheme()
  const { t } = useI18n()
  const options = [
    { value: 'light', label: t('theme.light'), icon: Sun },
    { value: 'dark', label: t('theme.dark'), icon: Moon },
    { value: 'system', label: t('theme.system'), icon: Monitor },
  ] as const
  const current = options.find((o) => o.value === theme) ?? options[2]
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <current.icon className="mr-2 h-4 w-4" />
        <span>{t('theme.label')}</span>
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        {options.map((o) => (
          <DropdownMenuItem key={o.value} onClick={() => setTheme(o.value)}>
            <o.icon className="mr-2 h-4 w-4" />
            <span>{o.label}</span>
            {theme === o.value && <Check className="ml-auto h-4 w-4" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}

function NavUser() {
  const { user, logout } = useAuth()
  const { isMobile, isMinimal, setOpenMobile } = useSidebar()
  const { t } = useI18n()
  if (!user) return null

  // Mobile renders inside a Radix Sheet (Dialog) with z-[9999] on the
  // overlay. A nested DropdownMenu portals to body and inherits z-50,
  // so the menu pops up behind the sheet and is invisible/unclickable.
  // Skip the dropdown on mobile: tap the row → /account directly,
  // with Log out as a sibling icon button so it's still one tap.
  // The desktop dropdown is unchanged.
  if (isMobile) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <div className="flex items-center gap-1">
            <SidebarMenuButton
              size="lg"
              asChild
              className="flex-1"
              onClick={() => setOpenMobile(false)}
            >
              <Link to="/account" aria-label={t('nav.openAccountAria')}>
                <Avatar className="h-8 w-8 rounded-lg">
                  <AvatarImage
                    src={user.avatar_url || ''}
                    alt={user.username || ''}
                  />
                  <AvatarFallback className="rounded-lg">
                    {user.username?.slice(0, 2).toUpperCase() || 'U'}
                  </AvatarFallback>
                </Avatar>
                <div className="grid min-w-0 flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">
                    {user.username || 'User'}
                  </span>
                  <span className="truncate text-xs">{user.email}</span>
                </div>
              </Link>
            </SidebarMenuButton>
            <button
              type="button"
              onClick={async () => {
                await logout()
              }}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              aria-label={t('nav.logout')}
              title={t('nav.logout')}
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </SidebarMenuItem>
      </SidebarMenu>
    )
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar className="h-8 w-8 rounded-lg">
                <AvatarImage
                  src={user.avatar_url || ''}
                  alt={user.username || ''}
                />
                <AvatarFallback className="rounded-lg">
                  {user.username?.slice(0, 2).toUpperCase() || 'U'}
                </AvatarFallback>
              </Avatar>
              {!isMinimal && (
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">
                    {user.username || 'User'}
                  </span>
                  <span className="truncate text-xs">{user.email}</span>
                </div>
              )}
              <ChevronsUpDown className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            side="right"
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                <Avatar className="h-8 w-8 rounded-lg">
                  <AvatarImage
                    src={user.avatar_url || ''}
                    alt={user.username || ''}
                  />
                  <AvatarFallback className="rounded-lg">
                    {user.username?.slice(0, 2).toUpperCase() || 'U'}
                  </AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">
                    {user.username || 'User'}
                  </span>
                  <span className="truncate text-xs">{user.email}</span>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />

            <DropdownMenuGroup>
              <DropdownMenuItem>
                <Link to="/account" className="flex items-center">
                  <BadgeCheck className="mr-2 h-4 w-4" />
                  <span>{t('nav.account')}</span>
                </Link>
              </DropdownMenuItem>
              {/* Appearance and display language live with the account rather
                  than as extra icons in the header. */}
              <ThemeSubmenu />
              <LanguageMenuSub />
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={async () => {
                await logout()
              }}
            >
              <LogOut />
              {t('nav.logout')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Default workspace nav (root /, /sandboxes, /proxy, plugins, …).
// ─────────────────────────────────────────────────────────────────────────────

interface NavProps {
  pluginItems: { title: string; url: string; icon: LucideIcon }[]
}

function ExtensionNav({ items }: { items?: ConsoleNavItem[] }) {
  const location = useLocation()
  const { isMinimal, isMobile, setOpenMobile } = useSidebar()
  const compact = isMinimal && !isMobile

  if (!items || items.length === 0) return null

  const sections: string[] = []
  const bySection = new Map<string, ConsoleNavItem[]>()
  for (const item of items) {
    const key = item.section ?? 'Enterprise'
    if (!bySection.has(key)) {
      bySection.set(key, [])
      sections.push(key)
    }
    bySection.get(key)!.push(item)
  }

  return (
    <>
      {sections.map((section) => (
        <SidebarGroup
          key={section}
          className={compact ? '' : 'group-data-[collapsible=icon]:hidden'}
        >
          <SidebarGroupLabel className={compact ? 'hidden' : ''}>
            {section}
          </SidebarGroupLabel>
          <SidebarMenu>
            {bySection.get(section)!.map((item) => {
              const isActive =
                location.pathname === item.path ||
                location.pathname.startsWith(item.path + '/')
              return (
                <SidebarMenuItem key={item.id}>
                  <SidebarMenuButton
                    asChild
                    tooltip={compact ? item.label : undefined}
                    className={cn(
                      'justify-center',
                      !compact && 'justify-start',
                      isActive &&
                        'wc-nav-active bg-sidebar-accent text-sidebar-accent-foreground'
                    )}
                  >
                    <Link to={item.path} onClick={() => setOpenMobile(false)}>
                      {item.icon}
                      {!compact && <span>{item.label}</span>}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )
            })}
          </SidebarMenu>
        </SidebarGroup>
      ))}
    </>
  )
}

function DefaultNav({ pluginItems }: NavProps) {
  const { isMinimal, isMobile, setOpenMobile } = useSidebar()
  const { t } = useI18n()
  const compact = isMinimal && !isMobile
  const location = useLocation()
  const { navItems: extraNavItems } = useConsoleExtensions()

  return (
    <>
      <EntityTree />
      <NavPlugins items={pluginItems} />
      <ExtensionNav items={extraNavItems} />
      <SidebarGroup className="mt-auto">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              tooltip={compact ? t('nav.settings') : undefined}
              className={cn(
                compact ? 'justify-center' : 'justify-start',
                isSettingsSidebarRoute(location.pathname) &&
                  'wc-nav-active bg-sidebar-accent text-sidebar-accent-foreground'
              )}
            >
              <Link
                to={SETTINGS_OVERVIEW_URL}
                onClick={() => setOpenMobile(false)}
              >
                <SettingsSolarIcon />
                {!compact && <span>{t('nav.settings')}</span>}
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroup>
    </>
  )
}

const SETTINGS_OVERVIEW_ITEM = {
  title: 'Overview',
  url: SETTINGS_OVERVIEW_URL,
  icon: OverviewSolarIcon,
}

function SettingsNav({ onBack }: { onBack: () => void }) {
  // The built-in groups, the links extensions add (an identity-provider
  // page from a console extension), and the audit log only for the roles
  // that can read it.
  const { t } = useI18n()
  const groups = useSettingsGroups()
  const { pathname } = useLocation()
  // Every url across every settings group, tabs included. Each section gets
  // the list minus its own items so active-state resolution sees the full
  // tree (prevents `/settings` lighting up on `/settings/keys`).
  const allSettingsUrls = [
    SETTINGS_OVERVIEW_URL,
    ...groups.flatMap((g) =>
      g.items.flatMap((i) => [i.url, ...(i.tabs ?? []).map((t) => t.url)])
    ),
  ]
  const tabbed = resolveSettingsTab(pathname, groups)?.item
  // What is left to set up is listed here until it is done or dismissed.
  const setup = setupMenuEntry(useGettingStarted())
  return (
    <>
      <SwapHeader
        title={t('nav.settings')}
        onBack={onBack}
        backLabel={t('nav.backToApp')}
      />
      <NavSection
        items={
          setup
            ? [
                SETTINGS_OVERVIEW_ITEM,
                {
                  ...setup,
                  icon: ChecklistSolarIcon,
                  activeWhen: (path) => path === setup.url,
                },
              ]
            : [SETTINGS_OVERVIEW_ITEM]
        }
        siblingUrls={allSettingsUrls}
      />
      {groups.map((group) => {
        const ownUrls = new Set(group.items.map((i) => i.url))
        const siblings = allSettingsUrls.filter((u) => !ownUrls.has(u))
        return (
          <NavSection
            key={group.label}
            label={group.label}
            // An entry with several pages is the one shown on any of them.
            items={group.items.map((item) => {
              const { ownsPath } = item
              if (ownsPath)
                return { ...item, activeWhen: () => ownsPath(pathname) }
              return item.tabs
                ? { ...item, activeWhen: () => item === tabbed }
                : item
            })}
            siblingUrls={siblings}
          />
        )
      })}
    </>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// AI nav — replaces the whole sidebar for the AI area (Providers, Usage,
// Limits, Activity). Back button returns to root.
// ─────────────────────────────────────────────────────────────────────────────

// Shared back-arrow header used by Settings, Project, and drill-down
// sub-views. `onBack` is a state callback — it never navigates.
//
// `backLabel` names the destination, and is only surfaced when the sidebar is
// collapsed: expanded, the row reads "← Analytics" (where you *are*, which the
// surrounding items already imply), but collapsed there is nothing but an arrow,
// so the tooltip has to say where it goes.
function SwapHeader({
  title,
  onBack,
  backLabel,
}: {
  title: string
  onBack: () => void
  backLabel?: string
}) {
  const { isMinimal, isMobile } = useSidebar()
  const { t } = useI18n()
  const resolvedBackLabel = backLabel ?? t('common.back')
  const compact = isMinimal && !isMobile
  // Collapsed, this used to render nothing at all — leaving a second-level nav
  // (e.g. a project's Analytics sub-items) with no way back out except
  // re-expanding the sidebar or using the breadcrumb.
  if (compact) {
    return (
      <SidebarGroup className="pb-0">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip={resolvedBackLabel}
              aria-label={resolvedBackLabel}
              onClick={onBack}
              className="justify-center text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroup>
    )
  }
  return (
    <SidebarGroup className="pb-0">
      <button
        type="button"
        onClick={onBack}
        aria-label={`${title} — ${resolvedBackLabel}`}
        className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        <span className="truncate font-medium text-foreground">{title}</span>
      </button>
    </SidebarGroup>
  )
}
