// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import type { SshServerView } from '@/api/client'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useIsInstanceAdmin } from '@/hooks/useIsInstanceAdmin'
import { useI18n } from '@/i18n'
import { fetchAllSshServers } from '@/lib/ssh-servers'
import { cn } from '@/lib/utils'
import { useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  ExternalLink,
  Loader2,
  Search,
  Server,
  Terminal,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'

export function isSshServerDeployable(server: SshServerView): boolean {
  return (
    Boolean(server.host_key_fingerprint?.trim()) &&
    server.status !== 'host_key_mismatch'
  )
}

function matchesServerSearch(server: SshServerView, query: string): boolean {
  if (!query) return true
  if (server.name.toLowerCase().includes(query)) return true
  if (server.host.toLowerCase().includes(query)) return true
  if (`${server.host}:${server.port}`.toLowerCase().includes(query)) return true
  return (server.tags ?? []).some((tag) => tag.toLowerCase().includes(query))
}

interface DeployTargetSelectorProps {
  /** Selected SSH server ID, or `null` for the default platform cluster target. */
  value: number | null
  onChange: (sshServerId: number | null) => void
  disabled?: boolean
  /** Optional reason explaining why the selected workload type cannot target SSH. */
  unsupportedReason?: string | null
}

/**
 * Allows instance administrators (`system:admin`) to target an agentless SSH
 * server directly while creating a project.
 *
 * Non-admin users never see this control and never trigger `/ssh-servers` reads,
 * matching the server's uniform `SystemAdmin` enforcement.
 */
export function DeployTargetSelector({
  value,
  onChange,
  disabled = false,
  unsupportedReason = null,
}: DeployTargetSelectorProps) {
  const isAdmin = useIsInstanceAdmin()
  const { t } = useI18n()
  const [searchQuery, setSearchQuery] = useState('')

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['ssh-servers', 'all'],
    queryFn: ({ signal }) => fetchAllSshServers({ signal }),
    enabled: isAdmin,
    staleTime: 30_000,
  })

  const servers = useMemo(() => data?.items ?? [], [data?.items])
  const totalCount = data?.total ?? servers.length
  const normalizedQuery = searchQuery.trim().toLowerCase()

  const filteredServers = useMemo(
    () => servers.filter((server) => matchesServerSearch(server, normalizedQuery)),
    [servers, normalizedQuery]
  )

  const selectedServer = useMemo(
    () =>
      value === null
        ? null
        : (servers.find((server) => server.id === value) ?? null),
    [servers, value]
  )

  const selectedHiddenBySearch = useMemo(
    () =>
      Boolean(
        normalizedQuery &&
          selectedServer &&
          !filteredServers.some((server) => server.id === selectedServer.id)
      ),
    [filteredServers, normalizedQuery, selectedServer]
  )

  if (!isAdmin) return null

  const deployableServers = servers.filter(isSshServerDeployable)
  const sshUnavailable = Boolean(unsupportedReason) || deployableServers.length === 0
  const mode: 'default' | 'ssh' =
    !unsupportedReason && value !== null ? 'ssh' : 'default'

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Terminal className="size-4 text-muted-foreground" />
          <span>{t('deployTarget.title')}</span>
        </CardTitle>
        <CardDescription>{t('deployTarget.description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(null)}
            className={cn(
              'flex items-start gap-3 rounded-lg border p-3.5 text-left transition-colors hover:border-primary/50',
              mode === 'default' && 'border-primary bg-primary/5 ring-1 ring-primary/20'
            )}
          >
            <Server className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-medium">{t('deployTarget.defaultLabel')}</p>
              <p className="text-xs text-muted-foreground">
                {t('deployTarget.defaultHint')}
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={disabled || sshUnavailable}
            onClick={() => {
              if (!unsupportedReason && value === null && deployableServers.length > 0) {
                onChange(deployableServers[0].id)
              }
            }}
            className={cn(
              'flex items-start gap-3 rounded-lg border p-3.5 text-left transition-colors',
              sshUnavailable
                ? 'cursor-not-allowed opacity-60'
                : 'hover:border-primary/50',
              mode === 'ssh' && 'border-primary bg-primary/5 ring-1 ring-primary/20'
            )}
          >
            <Terminal className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-medium">{t('deployTarget.sshLabel')}</p>
              <p className="text-xs text-muted-foreground">
                {t('deployTarget.sshMutexNote')}
              </p>
            </div>
          </button>
        </div>

        {unsupportedReason ? (
          <div className="flex items-center gap-2 rounded-md border border-dashed bg-muted/30 p-3 text-xs text-muted-foreground">
            <AlertCircle className="size-4 shrink-0" />
            <span>{unsupportedReason}</span>
          </div>
        ) : isLoading ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" />
            <span>{t('deployTarget.sshLoading')}</span>
          </div>
        ) : isError ? (
          <div className="flex items-center justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
            <div className="flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              <span>{t('deployTarget.sshLoadError')}</span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              {t('deployTarget.retry')}
            </Button>
          </div>
        ) : servers.length === 0 ? (
          <div className="flex flex-col gap-2 rounded-md border border-dashed bg-muted/30 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <p className="text-xs font-medium">
                {t('deployTarget.sshEmptyTitle')}
              </p>
              <p className="text-xs text-muted-foreground">
                {t('deployTarget.sshEmptyDescription')}
              </p>
            </div>
            <Button asChild variant="outline" size="sm" className="shrink-0">
              <Link to="/servers/ssh">
                <span>{t('deployTarget.sshEmptyAction')}</span>
                <ExternalLink className="ml-1.5 size-3.5" />
              </Link>
            </Button>
          </div>
        ) : deployableServers.length === 0 ? (
          <div className="flex flex-col gap-2 rounded-md border border-dashed bg-muted/30 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              {t('deployTarget.sshNoneVerifiedHint')}
            </p>
            <Button asChild variant="outline" size="sm" className="shrink-0">
              <Link to="/servers/ssh">
                <span>{t('deployTarget.sshEmptyAction')}</span>
                <ExternalLink className="ml-1.5 size-3.5" />
              </Link>
            </Button>
          </div>
        ) : mode === 'ssh' ? (
          <div className="space-y-2">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  disabled={disabled}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('deployTarget.sshSearchPlaceholder')}
                  aria-label={t('deployTarget.sshSearchPlaceholder')}
                  className="h-8 pl-8 text-xs"
                />
              </div>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {normalizedQuery
                  ? data?.truncated
                    ? t('deployTarget.sshFilteredCountTruncated', {
                        shown: String(filteredServers.length),
                        loaded: String(servers.length),
                        total: String(totalCount),
                      })
                    : t('deployTarget.sshFilteredCount', {
                        shown: String(filteredServers.length),
                        total: String(servers.length),
                      })
                  : t('deployTarget.sshServerCount', {
                      count: String(totalCount),
                    })}
              </span>
            </div>

            {data?.truncated && (
              <p className="text-[11px] text-amber-700 dark:text-amber-400">
                {t('deployTarget.sshTruncatedNote', {
                  shown: String(servers.length),
                  total: String(totalCount),
                })}
              </p>
            )}

            {normalizedQuery && filteredServers.length === 0 ? (
              <div className="space-y-2 rounded-md border border-dashed bg-muted/30 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-muted-foreground">
                    {t('deployTarget.sshNoSearchMatches')}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    disabled={disabled}
                    onClick={() => setSearchQuery('')}
                  >
                    {t('deployTarget.sshClearSearch')}
                  </Button>
                </div>
                {selectedServer && (
                  <div className="flex flex-wrap items-center gap-2 border-t pt-2">
                    <Badge variant="secondary" className="text-[10px]">
                      {t('deployTarget.sshSelectedBadge')}
                    </Badge>
                    <span className="font-medium">{selectedServer.name}</span>
                    <span className="font-mono text-muted-foreground">
                      {selectedServer.host}:{selectedServer.port}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <Select
                value={value !== null ? String(value) : ''}
                onValueChange={(next) => {
                  const parsed = Number(next)
                  if (Number.isInteger(parsed) && parsed > 0) {
                    onChange(parsed)
                  }
                }}
                disabled={disabled}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={t('deployTarget.sshSelectPlaceholder')}
                  />
                </SelectTrigger>
                <SelectContent>
                  {filteredServers.map((server) => {
                    const deployable = isSshServerDeployable(server)
                    return (
                      <SelectItem
                        key={server.id}
                        value={String(server.id)}
                        disabled={!deployable}
                      >
                        <div className="flex items-center gap-2">
                          <span>{server.name}</span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {server.host}:{server.port}
                          </span>
                          {!deployable && (
                            <Badge variant="outline" className="text-[10px]">
                              {server.status === 'host_key_mismatch'
                                ? t('deployTarget.sshMismatchBadge')
                                : t('deployTarget.sshUnverifiedBadge')}
                            </Badge>
                          )}
                        </div>
                      </SelectItem>
                    )
                  })}
                  {selectedHiddenBySearch && selectedServer && (
                    <>
                      <SelectSeparator />
                      <SelectGroup>
                        <SelectLabel className="text-[11px] font-normal text-muted-foreground">
                          {t('deployTarget.sshSelectedGroupLabel')}
                        </SelectLabel>
                        <SelectItem
                          key={selectedServer.id}
                          value={String(selectedServer.id)}
                          disabled={!isSshServerDeployable(selectedServer)}
                        >
                          <div className="flex items-center gap-2">
                            <span>{selectedServer.name}</span>
                            <span className="font-mono text-xs text-muted-foreground">
                              {selectedServer.host}:{selectedServer.port}
                            </span>
                            <Badge variant="secondary" className="text-[10px]">
                              {t('deployTarget.sshSelectedBadge')}
                            </Badge>
                          </div>
                        </SelectItem>
                      </SelectGroup>
                    </>
                  )}
                </SelectContent>
              </Select>
            )}
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
