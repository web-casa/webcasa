// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { ArrowRight } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { FeatureMaturityBadge } from '@/components/feature-maturity/FeatureMaturityBadge'
import { PageHeader } from '@/components/layout/PageContainer'
import { useBreadcrumbs } from '@/contexts/BreadcrumbContext'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useI18n } from '@/i18n'
import { useSettingsGroups } from './use-settings-groups'

/**
 * The page behind the Settings entry: every settings page by group, with one
 * line on what is set there. An index, like the other parents' overviews.
 */
export function SettingsOverviewPage() {
  const { t, tLabel } = useI18n()
  const groups = useSettingsGroups()
  const { setBreadcrumbs } = useBreadcrumbs()
  useEffect(() => {
    setBreadcrumbs([{ label: 'Settings', kind: 'static' }])
  }, [setBreadcrumbs])
  usePageTitle(t('settings.overviewTitle'))
  return (
    <>
      <PageHeader
        title={t('settings.overviewTitle')}
        description={t('settings.overviewSubtitle')}
      />
      {groups.map((group, groupIndex) => {
        const groupId = `settings-group-${
          group.label
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || groupIndex
        }-${groupIndex}`
        return (
          <section
            key={`${group.label}-${groupIndex}`}
            aria-labelledby={groupId}
            className="space-y-3"
          >
            <h2
              id={groupId}
              className="text-sm font-medium text-muted-foreground"
            >
              {tLabel(group.label)}
            </h2>
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {group.items.map((item) => (
                <li
                  key={item.id ?? item.url}
                  className="wc-card-interactive group relative flex min-w-0 items-start gap-3 rounded-[14px] border border-border bg-card p-4 shadow-2xs focus-within:border-ring/40 hover:border-ring/35 hover:shadow-sm"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-ring/15 bg-[var(--brand-tint)] text-[var(--status-info-fg)] [&>svg]:size-[18px]">
                    <item.icon />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-semibold">
                        {/* Stretched over the card: the whole card opens it. */}
                        <Link
                          to={item.url}
                          className="rounded-sm after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
                        >
                          {tLabel(item.title)}
                        </Link>
                      </h3>
                      <FeatureMaturityBadge
                        featureKey={item.featureKey}
                        compact
                      />
                    </div>
                    {(item.descriptionKey || item.description) && (
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {item.descriptionKey
                          ? t(item.descriptionKey)
                          : item.description}
                      </p>
                    )}
                  </div>
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                  />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </>
  )
}
