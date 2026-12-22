// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { PageNamedByChromeContext, type PageWidth } from '@webcasa/ds'
import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { PageContainer } from '@/components/layout/PageContainer'
import { useI18n } from '@/i18n'
import {
  resolveServerLocation,
  type ServerNavArea,
  type ServerNavTab,
} from '@/lib/server-navigation'
import { PageTabStrip, type PageTab } from './PageTabStrip'

const tabsOf = (
  area: ServerNavArea,
  current: ServerNavTab,
  tLabel: (label: string) => string
): PageTab[] =>
  (area.tabs ?? []).map((item) => ({
    key: item.url,
    title: tLabel(item.title),
    icon: item.icon,
    to: item.url,
    active: item.url === current.url,
    featureKey: item.featureKey,
  }))

/** The strip, then the page, which the selected tab names. */
function Chrome({
  width,
  label,
  tabs,
  children,
}: {
  width: PageWidth
  label: string
  tabs: PageTab[]
  children: ReactNode
}) {
  return (
    <PageContainer width={width} innerClassName="space-y-0">
      <PageTabStrip label={label} tabs={tabs} />
      {/* The selected tab names the page; its title is not printed twice. */}
      <PageNamedByChromeContext.Provider value={true}>
        {children}
      </PageNamedByChromeContext.Provider>
    </PageContainer>
  )
}

/**
 * The tabs above a server-wide area page.
 *
 * Each promoted top-level area (Databases, Domains, Alerts, Server) and each
 * multi-page Settings area (Proxy, Connect) renders its own flat row of
 * sub-tabs on its tab pages. Only a list page gets a strip: a record or a
 * form below it (a database, "Add domain") is one task and stands alone.
 * The strip owns the gutters here, so the page inside lines up with it and
 * adds none of its own.
 */
export function ServerAreaChrome({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const { t, tLabel } = useI18n()
  const { area, tab } = resolveServerLocation(pathname)
  if (!area || !area.tabs || !tab) return <>{children}</>
  return (
    <Chrome
      width={tab.width ?? 'full'}
      label={t('server.pagesAria', { name: tLabel(area.title) })}
      tabs={tabsOf(area, tab, tLabel)}
    >
      {children}
    </Chrome>
  )
}
