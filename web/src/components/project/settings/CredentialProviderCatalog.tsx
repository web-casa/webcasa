// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0
import { useState } from 'react'
import { CredentialProviderMark, useUrlSearchText } from '@temps-sdk/ds'
import type { ProviderPreset } from '@/api/client'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useI18n, type Locale, type TranslateFn } from '@/i18n'
import { localizeCredentialProviderDescription } from './http-checks'

function filterCredentialProviders(
  providers: ProviderPreset[],
  query: string,
  locale: Locale,
  t: TranslateFn
) {
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
  const autoLabel = t('projectChecks.catalog.automatic')
  const manualLabel = t('projectChecks.catalog.configureManually')
  return providers
    .filter((provider) => {
      const capability = provider.automatic
        ? `automatic daily ${autoLabel}`
        : `configure manually ${manualLabel}`
      const localizedDescription = localizeCredentialProviderDescription(
        provider.id,
        provider.description,
        locale,
        t
      )
      const text =
        `${provider.id} ${provider.name} ${provider.description} ${localizedDescription} ${provider.spec.url} ${capability}`.toLocaleLowerCase()
      return words.every((word) => text.includes(word))
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

export function CredentialProviderCatalog({
  providers,
  selectedId,
  onSelect,
}: {
  providers: ProviderPreset[]
  selectedId: string
  onSelect: (id: string) => void
}) {
  const { locale, t, tPlural } = useI18n()
  const [query, setQuery] = useUrlSearchText('provider_q')
  const [page, setPage] = useState(1)
  const filtered = filterCredentialProviders(providers, query, locale, t)
  const pageSize = 6
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const countText = tPlural(
    filtered.length,
    'projectChecks.catalog.count.one',
    'projectChecks.catalog.count.other'
  )
  return (
    <section
      aria-label={t('projectChecks.catalog.sectionAria')}
      className="space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-medium">
            {t('projectChecks.catalog.title')}{' '}
            <span className="text-sm text-muted-foreground">
              ({providers.length})
            </span>
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('projectChecks.catalog.description', {
              count: providers.filter((p) => p.automatic).length,
            })}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onSelect('custom')}
        >
          {t('projectChecks.source.customHttp')}
        </Button>
      </div>
      <Input
        aria-label={t('projectChecks.catalog.searchAria')}
        placeholder={t('projectChecks.catalog.searchPlaceholder')}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setPage(1)
        }}
      />
      <p className="text-xs text-muted-foreground">
        {t('projectChecks.catalog.disclaimer')}
      </p>
      <div className="overflow-hidden rounded-lg border">
        {filtered.length === 0 ? (
          <div role="status" className="p-6 text-sm text-muted-foreground">
            {t('projectChecks.catalog.empty')}
          </div>
        ) : (
          <ul className="divide-y">
            {filtered
              .slice((currentPage - 1) * pageSize, currentPage * pageSize)
              .map((provider) => (
                <li
                  key={provider.id}
                  className="flex items-start gap-3 px-4 py-3"
                >
                  <CredentialProviderMark provider={provider.id} />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">
                        {provider.name}
                      </span>
                      <Badge variant="secondary">
                        {provider.automatic
                          ? t('projectChecks.catalog.automatic')
                          : t('projectChecks.catalog.configureManually')}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {localizeCredentialProviderDescription(
                        provider.id,
                        provider.description,
                        locale,
                        t
                      )}
                    </p>
                    <p className="break-all font-mono text-xs text-muted-foreground">
                      GET {provider.spec.url}
                    </p>
                    <a
                      href={provider.documentation_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs underline underline-offset-4"
                    >
                      {t('projectChecks.catalog.docsLink')}
                      <span className="sr-only">
                        {' '}
                        {t('projectChecks.catalog.docsFor', {
                          name: provider.name,
                        })}
                      </span>
                    </a>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={
                      selectedId === provider.id ? 'secondary' : 'outline'
                    }
                    aria-pressed={selectedId === provider.id}
                    aria-label={t('projectChecks.catalog.useTemplateAria', {
                      name: provider.name,
                    })}
                    onClick={() => onSelect(provider.id)}
                  >
                    {selectedId === provider.id
                      ? t('projectChecks.catalog.selected')
                      : t('projectChecks.catalog.use')}
                  </Button>
                </li>
              ))}
          </ul>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span role="status">
          {countText}
          {filtered.length > pageSize
            ? ` · ${t('projectChecks.catalog.pageOf', {
                current: currentPage,
                total: totalPages,
              })}`
            : ''}
        </span>
        {filtered.length > pageSize && (
          <div className="flex gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              {t('projectChecks.catalog.prev')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={currentPage * pageSize >= filtered.length}
              onClick={() => setPage(currentPage + 1)}
            >
              {t('projectChecks.catalog.next')}
            </Button>
          </div>
        )}
      </div>
    </section>
  )
}
