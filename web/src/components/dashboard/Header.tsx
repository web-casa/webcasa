// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { getProjectsOptions } from '@/api/client/@tanstack/react-query.gen'
import { ActionCenterDrawer } from '@/components/dashboard/ActionCenterDrawer'
import { BackupAlertsButton } from '@/components/dashboard/BackupAlertsButton'
import { FeatureMaturityBadge } from '@/components/feature-maturity/FeatureMaturityBadge'
import { ServiceIcon } from '@/components/project/ServiceIcon'
import {
  useBreadcrumbs,
  type BreadcrumbItem as CrumbItem,
} from '@/contexts/BreadcrumbContext'
import { useI18n } from '@/i18n'
import { featureKeyForPath } from '@/lib/feature-maturity'
import { useConsoleExtensions } from '@webcasa/console-kit'
import { useQuery } from '@tanstack/react-query'
import { Check, ChevronsUpDown, Plus } from 'lucide-react'
import React, { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '../ui/breadcrumb'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '../ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import { Separator } from '../ui/separator'
import { SidebarTrigger } from '../ui/sidebar'

function ProjectSwitcher({
  currentSlug,
  label,
}: {
  currentSlug: string
  label: string
}) {
  const navigate = useNavigate()
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const { data } = useQuery({
    ...getProjectsOptions({ query: { page: 1, per_page: 100 } }),
    enabled: open,
  })
  const projects = useMemo(
    () =>
      (data?.projects ?? [])
        .slice()
        .sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
        ),
    [data?.projects]
  )

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t('nav.switchServiceAria', { label })}
          className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-md px-1.5 py-0.5 text-sm font-normal text-foreground transition-colors hover:bg-accent"
        >
          <span className="max-w-[120px] truncate sm:max-w-[200px] lg:max-w-[280px]">
            {label}
          </span>
          <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[280px] p-0"
        align="start"
        side="bottom"
        sideOffset={6}
      >
        <Command>
          <CommandInput placeholder={t('nav.findService')} />
          <CommandList>
            <CommandEmpty>{t('nav.noServicesFound')}</CommandEmpty>
            <CommandGroup>
              {projects.map((p) => {
                const isCurrent = p.slug === currentSlug
                return (
                  <CommandItem
                    key={p.id}
                    value={`${p.name} ${p.slug}`}
                    onSelect={() => {
                      setOpen(false)
                      if (!isCurrent) {
                        navigate(`/projects/${p.slug}`)
                      }
                    }}
                  >
                    <ServiceIcon service={p} size="xs" />
                    <span className="flex-1 truncate">{p.name}</span>
                    {isCurrent && (
                      <Check className="size-4 text-muted-foreground" />
                    )}
                  </CommandItem>
                )
              })}
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup>
              <CommandItem
                onSelect={() => {
                  setOpen(false)
                  navigate('/projects/new')
                }}
              >
                <Plus className="size-4" />
                <span>{t('nav.newService')}</span>
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

const STATIC_BREADCRUMB_ROUTES = new Set([
  '/',
  '/projects',
  '/settings',
  '/settings/overview',
  '/settings/nodes',
  '/servers/ssh',
  '/monitoring',
  '/monitoring/alarms',
  '/monitoring/alerts',
  '/monitoring/rules',
  '/monitoring/server',
  '/storage',
  '/domains',
  '/certificates',
  '/dns-providers',
  '/backups',
  '/delivery-profiles',
  '/account',
  '/setup',
  '/proxy',
  '/proxy-logs',
  '/audit-logs',
  '/users',
  '/teams',
])

function isStaticBreadcrumb(item: CrumbItem): boolean {
  if (item.kind === 'resource') return false
  if (item.kind === 'static') return true
  if (!item.href) return false
  const normalized = item.href.split(/[?#]/)[0]
  return (
    STATIC_BREADCRUMB_ROUTES.has(normalized) ||
    normalized.startsWith('/settings/')
  )
}

export function Header() {
  const { breadcrumbs } = useBreadcrumbs()
  const { tLabel } = useI18n()
  const location = useLocation()
  // Extension-provided header actions (e.g. EE's SRE Copilot), rendered
  // leftmost in the top-right control cluster.
  const { headerActions } = useConsoleExtensions()

  const projectSlugMatch = location.pathname.match(/^\/projects\/([^/]+)/)
  const projectSlug =
    projectSlugMatch &&
    !['new', 'import-wizard', 'import'].includes(projectSlugMatch[1])
      ? projectSlugMatch[1]
      : null
  const featureKey = featureKeyForPath(location.pathname)

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-border/80 bg-background/88 px-4 backdrop-blur-xl">
      <div className="flex w-full min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center overflow-hidden">
          <SidebarTrigger className="-ml-1 shrink-0" />
          <Separator orientation="vertical" className="mr-2 h-4 shrink-0" />
          <Breadcrumb className="min-w-0">
            <BreadcrumbList className="flex-nowrap min-w-0">
              {breadcrumbs.map((item, index) => {
                const isLast = index === breadcrumbs.length - 1
                const isProjectCrumb =
                  projectSlug !== null &&
                  (item.label === projectSlug ||
                    item.href === `/projects/${projectSlug}`)
                const displayLabel = isStaticBreadcrumb(item)
                  ? tLabel(item.label)
                  : item.label
                return (
                  <React.Fragment key={index}>
                    <BreadcrumbItem className="min-w-0">
                      {isProjectCrumb ? (
                        <ProjectSwitcher
                          currentSlug={projectSlug}
                          label={item.label}
                        />
                      ) : !isLast && item.href ? (
                        <BreadcrumbLink asChild href={item.href}>
                          <Link
                            to={item.href}
                            className="block max-w-[120px] truncate sm:max-w-[200px] lg:max-w-[260px]"
                          >
                            {displayLabel}
                          </Link>
                        </BreadcrumbLink>
                      ) : !isLast ? (
                        <span className="block max-w-[120px] truncate text-muted-foreground sm:max-w-[200px] lg:max-w-[260px]">
                          {displayLabel}
                        </span>
                      ) : (
                        <BreadcrumbPage className="block max-w-[160px] truncate sm:max-w-[280px] lg:max-w-[360px]">
                          {displayLabel}
                        </BreadcrumbPage>
                      )}
                    </BreadcrumbItem>
                    {!isLast && <BreadcrumbSeparator />}
                  </React.Fragment>
                )
              })}
            </BreadcrumbList>
          </Breadcrumb>
          <FeatureMaturityBadge featureKey={featureKey} className="ml-2" />
        </div>
        <div className="ml-auto flex shrink-0 items-center space-x-1 sm:space-x-2">
          {headerActions?.map((action) => (
            <React.Fragment key={action.id}>{action.element}</React.Fragment>
          ))}
          <ActionCenterDrawer />
          <BackupAlertsButton />
        </div>
      </div>
    </header>
  )
}
