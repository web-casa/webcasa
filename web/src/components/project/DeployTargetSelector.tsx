// SPDX-FileCopyrightText: 2024-2026 Temps Contributors
// SPDX-License-Identifier: MIT OR Apache-2.0

import { listSshServersOptions } from '@/api/client/@tanstack/react-query.gen'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useIsInstanceAdmin } from '@/hooks/useIsInstanceAdmin'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/utils'
import { useQuery } from '@tanstack/react-query'
import {
  AlertCircle,
  ExternalLink,
  Loader2,
  Server,
  Terminal,
} from 'lucide-react'
import { Link } from 'react-router'

export function isSshServerDeployable(server: SshServerView): boolean {
  return (
    Boolean(server.host_key_fingerprint?.trim()) &&
    server.status !== 'host_key_mismatch'
  )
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

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    ...listSshServersOptions(),
    enabled: isAdmin,
    staleTime: 30_000,
  })

  if (!isAdmin) return null

  const servers = data?.items ?? []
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
          <div className="space-y-1.5">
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
                {servers.map((server) => {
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
              </SelectContent>
            </Select>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
