// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import {
  getServicePreviewEnvironmentVariableNamesOptions,
  listManagedEnvironmentVariablesOptions,
} from '@/api/client/@tanstack/react-query.gen'
import type {
  ManagedEnvironmentVariable,
  ManagedEnvironmentVariableSource,
} from '@/api/client/types.gen'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { cn } from '@/lib/utils'
import { useI18n, type TranslationKey } from '@/i18n'
import {
  databaseProvidedEnvironmentVariable,
  findProvidedEnvironmentVariableCollision,
  groupManagedEnvironmentVariables,
  normalizeCreationPreset,
  type ProvidedEnvironmentVariableCollision,
} from '@/lib/provided-environment-variables'
import { useQueries, useQuery } from '@tanstack/react-query'
import {
  Braces,
  ChevronDown,
  Database,
  LockKeyhole,
  ServerCog,
  TriangleAlert,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

export interface ProvidedEnvironmentVariableDatabase {
  id: number
  name: string
  serviceType: string
}

interface ProvidedEnvironmentVariablesProps {
  preset: string
  databases: ProvidedEnvironmentVariableDatabase[]
  onVariablesChange?: (
    variables: ProvidedEnvironmentVariableCollision[] | null
  ) => void
}

const SOURCE_DETAILS: Record<
  ManagedEnvironmentVariableSource,
  { labelKey: TranslationKey; descriptionKey: TranslationKey }
> = {
  error_tracking: {
    labelKey: 'projectProvidedEnv.source.errorTracking.label',
    descriptionKey: 'projectProvidedEnv.source.errorTracking.description',
  },
  open_telemetry: {
    labelKey: 'projectProvidedEnv.source.openTelemetry.label',
    descriptionKey: 'projectProvidedEnv.source.openTelemetry.description',
  },
  temps: {
    labelKey: 'projectProvidedEnv.source.temps.label',
    descriptionKey: 'projectProvidedEnv.source.temps.description',
  },
}

const EMPTY_MANAGED_ENVIRONMENT_VARIABLES: ManagedEnvironmentVariable[] = []

export function ProvidedEnvironmentVariables({
  preset,
  databases,
  onVariablesChange,
}: ProvidedEnvironmentVariablesProps) {
  const { t, tPlural } = useI18n()
  const [isOpen, setIsOpen] = useState(false)
  const lastReportedVariablesRef = useRef('')
  const normalizedPreset = normalizeCreationPreset(preset)
  const platformQuery = useQuery({
    ...listManagedEnvironmentVariablesOptions({
      query: { preset: normalizedPreset },
    }),
    staleTime: 5 * 60 * 1000,
  })
  const databaseQueries = useQueries({
    queries: databases.map((database) => ({
      ...getServicePreviewEnvironmentVariableNamesOptions({
        path: { id: database.id },
      }),
      staleTime: 5 * 60 * 1000,
    })),
  })

  const platformVariables =
    platformQuery.data ?? EMPTY_MANAGED_ENVIRONMENT_VARIABLES
  const platformGroups = groupManagedEnvironmentVariables(platformVariables)
  const databaseVariableCount = databaseQueries.reduce(
    (count, query) => count + (query.data?.length ?? 0),
    0
  )
  const totalVariableCount = platformVariables.length + databaseVariableCount
  const isLoading =
    platformQuery.isLoading || databaseQueries.some((query) => query.isLoading)
  const collisionVariables = useMemo<ProvidedEnvironmentVariableCollision[]>(
    () => [
      ...platformVariables.map((variable) => ({
        name: variable.name,
        provider: 'Web.Casa',
        isUserOverridable: variable.is_user_overridable,
      })),
      ...databases.flatMap((database, index) =>
        (databaseQueries[index]?.data ?? []).map((name) =>
          databaseProvidedEnvironmentVariable(name, database.name)
        )
      ),
    ],
    [platformVariables, databases, databaseQueries]
  )
  const collisionVariablesSignature = JSON.stringify(collisionVariables)

  useEffect(() => {
    if (!onVariablesChange) return
    const hasError =
      platformQuery.isError || databaseQueries.some((query) => query.isError)
    if (isLoading || hasError) {
      if (lastReportedVariablesRef.current !== '__unavailable__') {
        lastReportedVariablesRef.current = '__unavailable__'
        onVariablesChange(null)
      }
      return
    }
    if (collisionVariablesSignature === lastReportedVariablesRef.current) return
    lastReportedVariablesRef.current = collisionVariablesSignature
    onVariablesChange(collisionVariables)
  }, [
    collisionVariables,
    collisionVariablesSignature,
    databaseQueries,
    isLoading,
    onVariablesChange,
    platformQuery.isError,
  ])

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <div className="overflow-hidden rounded-lg border border-primary/25 bg-primary/[0.035]">
        <CollapsibleTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            className="h-auto w-full justify-start rounded-none px-4 py-3 text-left hover:bg-primary/[0.06]"
            aria-label={
              isOpen
                ? t('projectProvidedEnv.hideAria')
                : t('projectProvidedEnv.showAria')
            }
          >
            <div className="flex w-full items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-primary/25 bg-background">
                <Braces className="h-4 w-4 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">
                    {t('projectProvidedEnv.title')}
                  </span>
                  {isLoading ? (
                    <Skeleton className="h-4 w-20 rounded-full" />
                  ) : totalVariableCount > 0 ? (
                    <Badge
                      variant="secondary"
                      className="font-mono text-[10px]"
                    >
                      {tPlural(
                        totalVariableCount,
                        'projectProvidedEnv.countOne',
                        'projectProvidedEnv.countOther'
                      )}
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-0.5 text-xs font-normal text-muted-foreground">
                  {t('projectProvidedEnv.subtitle')}
                </p>
              </div>
              <ChevronDown
                className={cn(
                  'h-4 w-4 shrink-0 text-muted-foreground transition-transform',
                  isOpen && 'rotate-180'
                )}
              />
            </div>
          </Button>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <div className="border-t border-primary/15 bg-background/65 px-4 py-4">
            {platformQuery.isError ? (
              <LoadError message={t('projectProvidedEnv.platformLoadError')} />
            ) : platformQuery.isLoading ? (
              <LoadingRow label={t('projectProvidedEnv.loadingPlatform')} />
            ) : (
              <div className="space-y-5">
                {platformGroups.map(({ source, variables }) => {
                  const details = SOURCE_DETAILS[source]
                  return (
                    <VariableGroup
                      key={source}
                      icon={<ServerCog className="h-3.5 w-3.5" />}
                      title={t(details.labelKey)}
                      description={t(details.descriptionKey)}
                      variables={variables}
                    />
                  )
                })}
              </div>
            )}

            <div className="mt-5 border-t pt-5">
              <div className="mb-3 flex items-start gap-2">
                <Database className="mt-0.5 h-3.5 w-3.5 text-muted-foreground" />
                <div>
                  <p className="text-xs font-medium">
                    {t('projectProvidedEnv.databasesTitle')}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {t('projectProvidedEnv.databasesDescription')}
                  </p>
                </div>
              </div>

              {databases.length === 0 ? (
                <p className="rounded-md border border-dashed px-3 py-2.5 text-xs text-muted-foreground">
                  {t('projectProvidedEnv.noDatabases')}
                </p>
              ) : (
                <div className="space-y-3">
                  {databases.map((database, index) => {
                    const query = databaseQueries[index]
                    return (
                      <div
                        key={database.id}
                        className="rounded-md border bg-muted/20 px-3 py-3"
                      >
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium">
                            {database.name}
                          </span>
                          <Badge
                            variant="outline"
                            className="font-mono text-[10px] font-normal"
                          >
                            {database.serviceType}
                          </Badge>
                        </div>
                        {query?.isError ? (
                          <LoadError
                            message={t('projectProvidedEnv.databaseLoadError')}
                          />
                        ) : query?.isLoading ? (
                          <LoadingRow
                            label={t('projectProvidedEnv.loadingDatabase')}
                          />
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {query?.data?.map((name) => (
                              <code
                                key={name}
                                className="rounded border bg-background px-1.5 py-1 text-[11px]"
                              >
                                {name}
                              </code>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  )
}

function VariableGroup({
  icon,
  title,
  description,
  variables,
}: {
  icon: React.ReactNode
  title: string
  description: string
  variables: ManagedEnvironmentVariable[]
}) {
  const { t } = useI18n()
  return (
    <section>
      <div className="mb-2 flex items-start gap-2">
        <span className="mt-0.5 text-muted-foreground">{icon}</span>
        <div>
          <p className="text-xs font-medium">{title}</p>
          <p className="text-[11px] text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="divide-y rounded-md border bg-muted/15">
        {variables.map((variable) => (
          <div
            key={variable.name}
            className="grid gap-1 px-3 py-2.5 sm:grid-cols-[minmax(14rem,auto)_1fr] sm:items-center sm:gap-4"
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <code className="truncate text-[11px] font-medium">
                {variable.name}
              </code>
              {variable.is_secret && (
                <LockKeyhole
                  className="h-3 w-3 shrink-0 text-muted-foreground"
                  aria-label={t('projectProvidedEnv.secretValueAria')}
                />
              )}
            </div>
            <p className="text-[11px] text-muted-foreground sm:text-right">
              {variable.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}

export function ProvidedEnvironmentVariableWarning({
  variableName,
  providedVariables,
}: {
  variableName: string
  providedVariables: ProvidedEnvironmentVariableCollision[]
}) {
  const { t } = useI18n()
  const normalizedName = variableName.trim()
  const collision = findProvidedEnvironmentVariableCollision(
    normalizedName,
    providedVariables
  )

  if (!collision) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-start gap-1.5 px-0.5 pt-0.5 text-[11px] leading-4 text-amber-700 dark:text-amber-300"
    >
      <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0 opacity-80" />
      <p>
        <code className="font-mono font-medium">{normalizedName}</code>{' '}
        {t(
          collision.isUserOverridable
            ? 'projectProvidedEnv.warning.overridable'
            : 'projectProvidedEnv.warning.nonOverridable',
          { provider: collision.provider }
        )}
      </p>
    </div>
  )
}

function LoadingRow({ label }: { label: string }) {
  return (
    <div
      className="space-y-2"
      aria-label={label}
      role="status"
      aria-live="polite"
    >
      <Skeleton className="h-3 w-2/5" />
      <Skeleton className="h-8 w-full" />
    </div>
  )
}

function LoadError({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-2 text-xs text-destructive">
      <TriangleAlert className="h-3.5 w-3.5" />
      {message}
    </div>
  )
}
